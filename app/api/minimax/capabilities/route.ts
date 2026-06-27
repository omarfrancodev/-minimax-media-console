import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getDefaultCapabilities,
  mergeCapabilities,
} from "@/lib/minimax/capabilities";
import { getPlanCapabilities, type PlanId, PLAN_IDS } from "@/lib/minimax/plans";
import { getVideoQuotaUsage } from "@/lib/usage/quota-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/capabilities
 *
 * Devuelve un snapshot efectivo que combina:
 *   - feature flags (env)
 *   - últimos CapabilityCheck
 *   - plan activo (UserPlan)
 *   - quota usage local
 */
export async function GET() {
  const latestPlan = await prisma.userPlan.findFirst({
    orderBy: { detectedAt: "desc" },
  });
  const planId: PlanId =
    latestPlan && (PLAN_IDS as readonly string[]).includes(latestPlan.plan)
      ? (latestPlan.plan as PlanId)
      : "unknown";
  const features = getDefaultCapabilities(planId);

  const probes = await prisma.capabilityCheck.findMany({
    orderBy: { checkedAt: "desc" },
    take: 50,
  });

  const plan = getPlanCapabilities(planId);
  const videoQuota = await getVideoQuotaUsage(planId);

  const snapshot = mergeCapabilities(
    features,
    probes.map((p) => ({
      feature: p.feature,
      modality: p.modality,
      model: p.model ?? undefined,
      status: p.status as
        | "unknown"
        | "available"
        | "blocked"
        | "rate_limited"
        | "failed"
        | "disabled",
      errorCode: p.errorCode,
      errorMessage: p.errorMessage ?? undefined,
      checkedAt: p.checkedAt.toISOString(),
    })),
    plan,
    latestPlan?.source ?? null,
    latestPlan?.detectedAt.toISOString() ?? null,
    videoQuota,
  );

  return NextResponse.json({ ok: true, data: snapshot });
}