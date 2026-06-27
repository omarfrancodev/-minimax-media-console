import { NextResponse } from "next/server";
import { videoAgentCreateRequestSchema } from "@/lib/minimax/schemas";
import { createVideoAgentTask } from "@/lib/minimax/video";
import { canExecuteFeature, getDefaultCapabilities } from "@/lib/minimax/capabilities";
import { prisma } from "@/lib/db";
import { createGeneration } from "@/lib/usage/tracker";
import { hasApiKey } from "@/lib/env";
import { planAllowsFeature, PLAN_IDS, type PlanId } from "@/lib/minimax/plans";
import { isVideoQuotaExhausted } from "@/lib/usage/quota-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/video/agent
 *
 * Crea una tarea de Video Agent usando un template predefinido (Diving,
 * Transformers, etc.). El template define qué inputs requiere (media + texto).
 */
export async function POST(req: Request) {
  if (!hasApiKey()) {
    return NextResponse.json(
      { ok: false, error: { kind: "auth", message: "API key no configurada" } },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "JSON inválido" } },
      { status: 400 },
    );
  }

  const parsed = videoAgentCreateRequestSchema.safeParse(body);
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

  const latestPlan = await prisma.userPlan.findFirst({ orderBy: { detectedAt: "desc" } });
  const planId: PlanId =
    latestPlan && (PLAN_IDS as readonly string[]).includes(latestPlan.plan)
      ? (latestPlan.plan as PlanId)
      : "unknown";

  if (!planAllowsFeature(planId, "videoAgent")) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "model_or_feature_unavailable",
          message: "Tu plan no incluye Video Agent templates.",
          retriable: false,
        },
      },
      { status: 403 },
    );
  }

  if (await isVideoQuotaExhausted(planId)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "quota",
          message: "Cuota diaria de video agotada.",
          retriable: false,
        },
      },
      { status: 429 },
    );
  }

  const features = getDefaultCapabilities(planId);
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

  if (!canExecuteFeature(features.video, probeForCheck)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "model_or_feature_unavailable",
          message: "Video no habilitado. Ejecuta primero un probe.",
          retriable: false,
        },
      },
      { status: 403 },
    );
  }

  // Resolver file_ids a URLs
  const buildUrlForFileId = (id: number) =>
    `https://filecdn.minimax.chat/voice_clone/${id}`;

  const generation = await createGeneration({
    modality: "video",
    model: parsed.data.templateId,
    endpoint: "/v1/video_agent",
    status: "running",
    title: `Video Agent · ${parsed.data.templateId}`,
    inputSummary: parsed.data.templateId,
    params: {
      templateId: parsed.data.templateId,
      mediaFileIds: parsed.data.mediaFileIds,
      textInputs: parsed.data.textInputs,
    },
  });

  await prisma.generation.update({
    where: { id: generation.id },
    data: { sourceKind: "video_agent" },
  });

  const result = await createVideoAgentTask({
    templateId: parsed.data.templateId,
    mediaInputUrls: parsed.data.mediaFileIds.map(buildUrlForFileId),
    textInputs: parsed.data.textInputs,
  });

  if (!result.ok || !result.taskId) {
    return NextResponse.json(
      { ok: false, error: result.error, generationId: generation.id },
      { status: 502 },
    );
  }

  await prisma.generation.update({
    where: { id: generation.id },
    data: { externalTaskId: result.taskId },
  });

  return NextResponse.json({
    ok: true,
    generationId: generation.id,
    taskId: result.taskId,
  });
}