import { NextResponse } from "next/server";
import { videoCreateRequestSchema } from "@/lib/minimax/schemas";
import { createVideoTask } from "@/lib/minimax/video";
import { canExecuteFeature, getDefaultCapabilities } from "@/lib/minimax/capabilities";
import { prisma } from "@/lib/db";
import { createGeneration } from "@/lib/usage/tracker";
import { hasApiKey } from "@/lib/env";
import { resolvePrompt } from "@/lib/prompts/extract-refined";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/video/tasks
 * Crea una nueva tarea de video. Bloquea si capability no permite.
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

  const features = getDefaultCapabilities();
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

  const finalPrompt = resolvePrompt({
    prompt: parsed.data.prompt,
    refinedPrompt: parsed.data.refinedPrompt,
  });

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
    },
  });

  const result = await createVideoTask({
    prompt: finalPrompt,
    model: parsed.data.model,
    duration: parsed.data.duration,
    resolution: parsed.data.resolution,
  });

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
