import { NextResponse } from "next/server";
import { videoProbeRequestSchema } from "@/lib/minimax/schemas";
import { createVideoTask } from "@/lib/minimax/video";
import {
  canExecuteFeature,
  getDefaultCapabilities,
  type FeatureStatus,
} from "@/lib/minimax/capabilities";
import { prisma } from "@/lib/db";
import { recordCapabilityCheck } from "@/lib/usage/tracker";
import { hasApiKey } from "@/lib/env";
import { normalizeErrorKind } from "@/lib/minimax/error-normalize";
import { PLAN_IDS, type PlanId } from "@/lib/minimax/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/video/probe
 *
 * Ejecuta un probe real que consume cuota para validar la capacidad.
 * Requiere confirmación explícita.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "JSON inválido" } },
      { status: 400 },
    );
  }

  const parsed = videoProbeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "validation",
          message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        },
      },
      { status: 400 },
    );
  }

  if (!hasApiKey()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "auth",
          code: "MISSING_API_KEY",
          message: "API key no configurada",
          retriable: false,
        },
      },
      { status: 503 },
    );
  }

  // Resolver plan activo para que `getDefaultCapabilities` aplique las reglas
  // correctas (plan gana sobre env salvo kill switch).
  const latestPlan = await prisma.userPlan.findFirst({ orderBy: { detectedAt: "desc" } });
  const planId: PlanId =
    latestPlan && (PLAN_IDS as readonly string[]).includes(latestPlan.plan)
      ? (latestPlan.plan as PlanId)
      : "unknown";
  const features = getDefaultCapabilities(planId);
  const videoFeature = features.video;
  const lastProbe = await prisma.capabilityCheck.findFirst({
    where: { feature: "video" },
    orderBy: { checkedAt: "desc" },
  });

  const probeForCheck: import("@/lib/minimax/capabilities").CapabilityProbe | undefined = lastProbe
    ? {
        feature: lastProbe.feature,
        modality: lastProbe.modality,
        model: lastProbe.model ?? undefined,
        status: lastProbe.status as import("@/lib/minimax/capabilities").FeatureStatus,
        errorCode: lastProbe.errorCode ?? null,
        errorMessage: lastProbe.errorMessage ?? undefined,
        checkedAt: lastProbe.checkedAt.toISOString(),
      }
    : undefined;

  if (!canExecuteFeature(videoFeature, probeForCheck)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "model_or_feature_unavailable",
          message: "Video no disponible. Ejecuta primero un probe con confirmación.",
          retriable: false,
        },
      },
      { status: 403 },
    );
  }

  // El probe dispara una mini-creación de task. Usamos un prompt inocuo.
  const probePrompt = "A simple test clip, 1 second of a calm blue sky, no motion.";

  const result = await createVideoTask({
    prompt: probePrompt,
    model: parsed.data.model,
    duration: parsed.data.duration,
    resolution: parsed.data.resolution,
  });

  if (!result.ok) {
    const status: FeatureStatus = "failed";
    await recordCapabilityCheck({
      feature: "video",
      modality: "video",
      model: parsed.data.model,
      endpoint: "/v1/video_generation",
      status,
      error: result.error
        ? {
            kind: normalizeErrorKind(result.error.kind),
            code: result.error.code,
            message: result.error.message,
            httpStatus: 502,
            retriable: false,
          }
        : undefined,
      rawResponse: result.raw,
    });
    return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
  }

  await recordCapabilityCheck({
    feature: "video",
    modality: "video",
    model: parsed.data.model,
    endpoint: "/v1/video_generation",
    status: "available",
    rawResponse: { taskId: result.taskId },
  });

  return NextResponse.json({
    ok: true,
    probeTaskId: result.taskId,
    model: parsed.data.model,
    duration: parsed.data.duration,
    resolution: parsed.data.resolution,
  });
}
