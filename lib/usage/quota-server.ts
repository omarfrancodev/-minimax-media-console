import "server-only";
import { prisma } from "@/lib/db";
import { PLAN_CATALOG, type PlanId } from "@/lib/minimax/plans";
import { startOfDayLocal, endOfDayLocal } from "@/lib/usage/quota-helpers";

/**
 * Quota tracking local.
 *
 * Importante: la cuota que llevamos aquí es la cuenta de generaciones registradas
 * en la DB local. NO es la cuota real de MiniMax (que puede consumir desde otros
 * clientes). La UI debe mostrar siempre un disclaimer.
 */

export interface VideoQuotaUsage {
  plan: PlanId;
  dailyQuota: number;
  usedToday: number;
  /** `remaining` puede ser negativo cuando se supera la cuota; UI mostrará "agotado". */
  remaining: number;
  /** Próximo reset a 00:00 hora local. */
  resetAt: Date;
}

const VIDEO_COUNT_STATUSES = ["completed", "running", "failed"] as const;

/**
 * Calcula el uso de cuota de video para el plan activo.
 *
 * - Cuenta generaciones con `modality = "video"` y status en
 *   `[completed, running, failed]` desde `startOfDay()`.
 * - `remaining` puede ser negativo (la UI debe mostrar "agotado").
 */
export async function getVideoQuotaUsage(plan: PlanId): Promise<VideoQuotaUsage> {
  const caps = PLAN_CATALOG[plan];
  const dailyQuota = caps.dailyVideoQuota;
  const resetAt = endOfDayLocal();
  const start = startOfDayLocal();

  const usedToday = await prisma.generation.count({
    where: {
      modality: "video",
      status: { in: [...VIDEO_COUNT_STATUSES] },
      createdAt: { gte: start },
    },
  });

  const remaining = dailyQuota === 0 ? 0 : dailyQuota - usedToday;

  return {
    plan,
    dailyQuota,
    usedToday,
    remaining,
    resetAt,
  };
}

/**
 * ¿La cuota diaria de video está agotada?
 * Helper para gating en BFF/UI.
 */
export async function isVideoQuotaExhausted(plan: PlanId): Promise<boolean> {
  const usage = await getVideoQuotaUsage(plan);
  return usage.dailyQuota > 0 && usage.remaining <= 0;
}