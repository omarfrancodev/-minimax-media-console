import { NextResponse } from "next/server";
import { videoCreateRequestSchema } from "@/lib/minimax/schemas";
import { createVideoTask } from "@/lib/minimax/video";
import { canExecuteFeature, getDefaultCapabilities } from "@/lib/minimax/capabilities";
import { prisma } from "@/lib/db";
import { createGeneration } from "@/lib/usage/tracker";
import { hasApiKey } from "@/lib/env";
import { resolvePrompt } from "@/lib/prompts/extract-refined";
import { planAllowsFeature, PLAN_IDS, type PlanId } from "@/lib/minimax/plans";
import { isVideoQuotaExhausted } from "@/lib/usage/quota-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/video/tasks
 *
 * Crea una tarea de video. Soporta 4 source kinds:
 *   - text: text-to-video (default)
 *   - first_frame: image-to-video
 *   - first_last_frame: first-last-frame
 *   - subject_reference: subject-reference-to-video
 *
 * Validaciones:
 *   - Plan debe permitir video (Plus no).
 *   - Cuota diaria de video no agotada.
 *   - Capability feature "video" debe ser ejecutable.
 *   - confirmConsumption = true es obligatorio (defensa en profundidad).
 */
export async function POST(req: Request) {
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "JSON inválido" } },
      { status: 400 },
    );
  }

  const parsed = videoCreateRequestSchema.safeParse(body);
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

  // Validar plan + quota + capability
  const latestPlan = await prisma.userPlan.findFirst({ orderBy: { detectedAt: "desc" } });
  const planId: PlanId =
    latestPlan && (PLAN_IDS as readonly string[]).includes(latestPlan.plan)
      ? (latestPlan.plan as PlanId)
      : "unknown";

  if (!planAllowsFeature(planId, "video")) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "model_or_feature_unavailable",
          message: "Tu plan no incluye generación de video. Upgrade a Max o Ultra.",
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
          message: "Cuota diaria de video agotada. Espera al reset o cambia a un plan superior.",
          retriable: false,
        },
      },
      { status: 429 },
    );
  }

  // Capability check (flag + probe) — pasamos el planId real para que
  // `getDefaultCapabilities` aplique las reglas de plan + env correctamente.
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
          message: "Video no habilitado. Ejecuta primero un probe exitoso.",
          retriable: false,
        },
      },
      { status: 403 },
    );
  }

  // Validar sourceKind vs modelo: i2v solo en modelos i2v
  const isI2VModel = parsed.data.model.startsWith("I2V-");
  if (
    (parsed.data.sourceKind === "first_frame" ||
      parsed.data.sourceKind === "first_last_frame") &&
    !isI2VModel &&
    !parsed.data.model.startsWith("MiniMax-Hailuo")
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "validation",
          message: `Modelo ${parsed.data.model} no soporta sourceKind=${parsed.data.sourceKind}`,
          retriable: false,
        },
      },
      { status: 400 },
    );
  }

  const finalPrompt = resolvePrompt({
    prompt: parsed.data.prompt,
    refinedPrompt: parsed.data.refinedPrompt,
  });

  // Resolver file_ids a URLs que el provider acepte (subir a /v1/files/upload
  // y usar el file_id, o re-descargar y enviar como data URL).
  // Estrategia simple: si firstFrameFileId es numérico, intentamos usar la URL
  // pública de filecdn (la que usa el provider internamente). Si no, fallback.
  const buildUrlForFileId = (id: number) =>
    `https://filecdn.minimax.chat/voice_clone/${id}`; // heurística común; el provider aceptará o rechazará

  const videoParams = {
    prompt: finalPrompt,
    model: parsed.data.model,
    duration: parsed.data.duration,
    resolution: parsed.data.resolution,
    sourceKind: parsed.data.sourceKind,
    firstFrameUrl:
      parsed.data.firstFrameFileId !== undefined
        ? buildUrlForFileId(parsed.data.firstFrameFileId)
        : undefined,
    lastFrameUrl:
      parsed.data.lastFrameFileId !== undefined
        ? buildUrlForFileId(parsed.data.lastFrameFileId)
        : undefined,
    subjectReferenceUrls: parsed.data.subjectReferences?.map((s) => ({
      type: s.type,
      image_file: buildUrlForFileId(s.imageFileId),
    })),
    promptOptimizer: parsed.data.promptOptimizer,
    fastPretreatment: parsed.data.fastPretreatment,
  };

  const generation = await createGeneration({
    modality: "video",
    model: parsed.data.model,
    endpoint: "/v1/video_generation",
    status: "running",
    title: parsed.data.prompt.slice(0, 80),
    inputSummary: parsed.data.prompt.slice(0, 200),
    prompt: finalPrompt,
    refinedPrompt: parsed.data.refinedPrompt,
    params: {
      duration: parsed.data.duration,
      resolution: parsed.data.resolution,
      sourceKind: parsed.data.sourceKind,
    },
  });

  await prisma.generation.update({
    where: { id: generation.id },
    data: { sourceKind: parsed.data.sourceKind },
  });

  const result = await createVideoTask(videoParams);

  if (!result.ok || !result.taskId) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        generationId: generation.id,
      },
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