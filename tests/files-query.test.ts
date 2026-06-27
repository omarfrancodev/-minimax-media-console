import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    generation: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import { queryLocalFiles } from "@/lib/storage/query-files";

describe("queryLocalFiles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.generation.findMany).mockResolvedValue([]);
    vi.mocked(prisma.generation.count).mockResolvedValue(0);
  });

  it("filtra por modality='image' cuando se pasa", async () => {
    await queryLocalFiles({ modality: "image" });
    expect(prisma.generation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          outputPath: { not: null },
          modality: "image",
        }),
      }),
    );
  });

  it("no filtra modality cuando es 'all'", async () => {
    await queryLocalFiles({ modality: "all" });
    const call = vi.mocked(prisma.generation.findMany).mock.calls[0][0];
    const where = call?.where as Record<string, unknown>;
    expect(where.modality).toBeUndefined();
  });

  it("aplica búsqueda case-insensitive en title/inputSummary/prompt", async () => {
    await queryLocalFiles({ search: "gato" });
    expect(prisma.generation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { title: { contains: "gato" } },
            { inputSummary: { contains: "gato" } },
            { prompt: { contains: "gato" } },
          ],
        }),
      }),
    );
  });

  it("ignora search vacío o whitespace", async () => {
    await queryLocalFiles({ search: "   " });
    const call = vi.mocked(prisma.generation.findMany).mock.calls[0][0];
    const where = call?.where as Record<string, unknown>;
    expect(where.OR).toBeUndefined();
  });

  it("clamp take a rango [1, 200]", async () => {
    await queryLocalFiles({ take: 500 });
    expect(prisma.generation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 200 }),
    );
    await queryLocalFiles({ take: -1 });
    expect(prisma.generation.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 1 }),
    );
    await queryLocalFiles({ take: 10 });
    expect(prisma.generation.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 10 }),
    );
  });

  it("skip negativo se trata como 0", async () => {
    await queryLocalFiles({ skip: -10 });
    expect(prisma.generation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0 }),
    );
  });

  it("retorna items con createdAt como ISO string", async () => {
    const now = new Date("2026-06-26T10:00:00Z");
    vi.mocked(prisma.generation.findMany).mockResolvedValue([
      {
        id: "g1",
        modality: "image",
        model: "image-01",
        endpoint: "/v1/image_generation",
        status: "completed",
        title: null,
        inputSummary: null,
        prompt: "test",
        refinedPrompt: null,
        outputPath: "images/x.png",
        outputUrl: null,
        outputMimeType: "image/png",
        estimatedCostUsd: 0.01,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
      },
    ] as never);
    const result = await queryLocalFiles();
    expect(result.items[0].createdAt).toBe(now.toISOString());
  });

  it("retorna total como número", async () => {
    vi.mocked(prisma.generation.count).mockResolvedValue(42);
    const result = await queryLocalFiles();
    expect(result.total).toBe(42);
  });
});