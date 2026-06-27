import { describe, it, expect, beforeEach, vi } from "vitest";
import { startOfDayLocal, endOfDayLocal } from "@/lib/usage/quota-helpers";
import { getVideoQuotaUsage } from "@/lib/usage/quota";

// Mock de prisma (solo usado por getVideoQuotaUsage)
vi.mock("@/lib/db", () => ({
  prisma: {
    generation: {
      count: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

describe("startOfDayLocal", () => {
  it("devuelve un Date con horas/minutos/segundos en 0", () => {
    const input = new Date("2026-06-26T15:42:33.123Z");
    const result = startOfDayLocal(input);
    expect(result.getHours()).toBe(0);
    expect(result.getMinutes()).toBe(0);
    expect(result.getSeconds()).toBe(0);
    expect(result.getMilliseconds()).toBe(0);
  });

  it("conserva el día calendario local (no UTC)", () => {
    // Si la zona horaria es UTC-6 (Mexico), las 23:00 UTC del 25 son las 17:00 local del 25.
    // startOfDayLocal debe devolver 2026-06-25 00:00:00 local.
    const local = new Date(2026, 5, 25, 23, 0, 0, 0); // 25 jun 23:00 local
    const start = startOfDayLocal(local);
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(5); // junio (0-indexed)
    expect(start.getDate()).toBe(25);
    expect(start.getHours()).toBe(0);
  });
});

describe("endOfDayLocal", () => {
  it("devuelve el inicio del día siguiente", () => {
    const input = new Date(2026, 5, 26, 15, 0, 0, 0);
    const result = endOfDayLocal(input);
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(5);
    expect(result.getDate()).toBe(27);
    expect(result.getHours()).toBe(0);
  });

  it("maneja correctamente fin de mes", () => {
    const input = new Date(2026, 5, 30, 15, 0, 0, 0); // 30 junio
    const result = endOfDayLocal(input);
    expect(result.getMonth()).toBe(6); // julio
    expect(result.getDate()).toBe(1);
  });
});

describe("getVideoQuotaUsage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Max con 2 generaciones hoy devuelve remaining=1", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(2);
    const usage = await getVideoQuotaUsage("max");
    expect(usage.dailyQuota).toBe(3);
    expect(usage.usedToday).toBe(2);
    expect(usage.remaining).toBe(1);
    expect(usage.plan).toBe("max");
  });

  it("Max con 5 generaciones hoy devuelve remaining=-2 (sobre-consumo)", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(5);
    const usage = await getVideoQuotaUsage("max");
    expect(usage.remaining).toBe(-2);
  });

  it("Ultra con 0 usos devuelve remaining=5", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(0);
    const usage = await getVideoQuotaUsage("ultra");
    expect(usage.dailyQuota).toBe(5);
    expect(usage.remaining).toBe(5);
  });

  it("Plus siempre devuelve remaining=0 (no incluido)", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(0);
    const usage = await getVideoQuotaUsage("plus");
    expect(usage.dailyQuota).toBe(0);
    expect(usage.remaining).toBe(0);
  });

  it("unknown devuelve remaining=0 incluso con generaciones", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(10);
    const usage = await getVideoQuotaUsage("unknown");
    expect(usage.dailyQuota).toBe(0);
    expect(usage.remaining).toBe(0);
    // Pero usedToday refleja lo que hay en DB (informativo)
    expect(usage.usedToday).toBe(10);
  });

  it("filtra por modality='video' y statuses completed/running/failed", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(1);
    await getVideoQuotaUsage("max");
    expect(prisma.generation.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          modality: "video",
          status: { in: ["completed", "running", "failed"] },
        }),
      }),
    );
  });

  it("incluye filtro createdAt >= start of today", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(0);
    await getVideoQuotaUsage("max");
    const call = vi.mocked(prisma.generation.count).mock.calls[0][0];
    const where = call?.where as { createdAt: { gte: Date } };
    expect(where.createdAt.gte).toBeInstanceOf(Date);
    expect(where.createdAt.gte.getHours()).toBe(0);
  });
});