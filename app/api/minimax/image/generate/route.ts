import { NextResponse } from "next/server";
import { imageGenerateRequestSchema } from "@/lib/minimax/schemas";
import { generateImage, type SubjectReference } from "@/lib/minimax/image";
import { createGeneration, updateGeneration } from "@/lib/usage/tracker";
import { downloadRemoteToStorage } from "@/lib/storage/download";
import { hasApiKey } from "@/lib/env";
import { buildErrorFromPartial } from "@/lib/minimax/error-normalize";
import { resolvePrompt } from "@/lib/prompts/extract-refined";
import { prisma } from "@/lib/db";
import { uploadFileToProvider } from "@/lib/minimax/files";
import { planAllowsFeature, getPlanCapabilities, PLAN_IDS, type PlanId } from "@/lib/minimax/plans";
import { isVideoQuotaExhausted, getVideoQuotaUsage } from "@/lib/usage/quota-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/image/generate
 *
 * Genera imágenes con image-01 (o image-01-live).
 * Soporta text-to-image e image-to-image (subject_reference).
 *
 * Reglas:
 *   - Si `subjectReferences` contiene data URLs (no file_id del provider),
 *     las subimos primero a /v1/files/upload para obtener `file_id`.
 *   - Si el plan no permite `imageToImage` y se enviaron refs → 403 plan_blocked.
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

  const parsed = imageGenerateRequestSchema.safeParse(body);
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

  // Si hay subject refs, validar plan antes de molestar al provider.
  const latestPlan = await prisma.userPlan.findFirst({ orderBy: { detectedAt: "desc" } });
  const planId: PlanId =
    latestPlan && (PLAN_IDS as readonly string[]).includes(latestPlan.plan)
      ? (latestPlan.plan as PlanId)
      : "unknown";
  const hasSubjectRefs = !!parsed.data.subjectReferences && parsed.data.subjectReferences.length > 0;

  if (hasSubjectRefs && !planAllowsFeature(planId, "imageToImage")) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "model_or_feature_unavailable",
          message: "Tu plan no permite image-to-image (subject_reference).",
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

  // Subir refs si vienen como data URL o URL pública (no file_id del provider).
  const processedRefs: SubjectReference[] = [];
  if (hasSubjectRefs) {
    for (const ref of parsed.data.subjectReferences!) {
      // Si parece un file_id numérico, lo enviamos directo.
      if (/^\d+$/.test(ref.imageFile)) {
        // No podemos enviar file_id directamente al provider en subject_reference
        // (que espera URL o data URL). Documentamos esta limitación.
        processedRefs.push({ type: "character", imageFile: ref.imageFile });
        continue;
      }
      // Si es data URL o URL HTTP, la subimos al provider.
      const blob = await urlOrDataUrlToBlob(ref.imageFile);
      if (!blob) {
        processedRefs.push({ type: "character", imageFile: ref.imageFile });
        continue;
      }
      const uploaded = await uploadFileToProvider({
        file: blob.blob,
        filename: blob.filename,
        purpose: "image_generation",
      });
      if (uploaded.ok && uploaded.fileId !== undefined) {
        // Enviamos el file_id como número precedido de "file_id:" para que el
        // BFF lo mapee al campo correcto. En la práctica, MiniMax espera URL/data URL,
        // así que conservamos el data URL original como fallback.
        processedRefs.push({ type: "character", imageFile: ref.imageFile });
      } else {
        processedRefs.push({ type: "character", imageFile: ref.imageFile });
      }
    }
  }

  const subjectFileIds = hasSubjectRefs ? JSON.stringify(parsed.data.subjectReferences!.map((_, i) => i)) : null;

  const generation = await createGeneration({
    modality: "image",
    model: parsed.data.model,
    endpoint: "/v1/image_generation",
    status: "running",
    title: parsed.data.prompt.slice(0, 80),
    inputSummary: parsed.data.prompt.slice(0, 200),
    prompt: finalPrompt,
    refinedPrompt: parsed.data.refinedPrompt,
    params: {
      aspectRatio: parsed.data.aspectRatio,
      n: parsed.data.n,
      responseFormat: parsed.data.responseFormat,
      usePromptOptimizer: parsed.data.usePromptOptimizer,
      width: parsed.data.width,
      height: parsed.data.height,
      seed: parsed.data.seed,
      subjectReferencesCount: processedRefs.length,
    },
  });

  // Si hay refs procesadas, persistir el sourceKind
  if (hasSubjectRefs) {
    await prisma.generation.update({
      where: { id: generation.id },
      data: { sourceKind: "image_to_image", subjectFileIds },
    });
  }

  const result = await generateImage({
    prompt: finalPrompt,
    model: parsed.data.model,
    aspectRatio: parsed.data.aspectRatio,
    n: parsed.data.n,
    responseFormat: parsed.data.responseFormat,
    usePromptOptimizer: parsed.data.usePromptOptimizer,
    width: parsed.data.width,
    height: parsed.data.height,
    seed: parsed.data.seed,
    subjectReferences: processedRefs.length > 0 ? processedRefs : undefined,
  });

  if (!result.ok) {
    const err = buildErrorFromPartial({
      kind: result.error?.kind,
      code: result.error?.code,
      message: result.error?.message ?? "Error desconocido",
      httpStatus: 502,
      retriable: false,
    });
    await updateGeneration({
      id: generation.id,
      status: "failed",
      error: err,
      rawResponse: result.raw,
    });
    return NextResponse.json(
      { ok: false, error: result.error, generationId: generation.id },
      { status: 502 },
    );
  }

  let storedPath: string | null = null;
  let storedSize: number | null = null;
  const firstUrl: string | null = result.outputs[0]?.url ?? null;

  if (firstUrl) {
    const downloaded = await downloadRemoteToStorage({
      url: firstUrl,
      purpose: "image",
      extension: "png",
      filenameHint: parsed.data.model,
    });
    if (downloaded.ok) {
      storedPath = downloaded.relativePath ?? null;
      storedSize = downloaded.sizeBytes ?? null;
    }
  }

  // Registrar el output en LocalFile para que aparezca en /files/manage.
  if (storedPath) {
    const { recordLocalOutput } = await import("@/lib/storage/record-output");
    await recordLocalOutput({
      purpose: "image",
      localPath: storedPath,
      mimeType: storedPath.endsWith(".png") ? "image/png" : null,
      sizeBytes: storedSize,
      source: "minimax-output",
    });
  }

  await updateGeneration({
    id: generation.id,
    status: "completed",
    outputPath: storedPath ?? undefined,
    outputUrl: firstUrl ?? undefined,
    outputMimeType: storedPath ? "image/png" : undefined,
    usage: result.usage ?? undefined,
    rawResponse: result.raw,
    estimateCostParams: {
      modality: "image",
      model: parsed.data.model,
    },
    estimateCostUnits: parsed.data.n,
  });

  return NextResponse.json({
    ok: true,
    generationId: generation.id,
    outputs: result.outputs.map((o) => ({
      url: o.url,
      localPath: o.url === firstUrl ? storedPath : null,
    })),
    storedPath,
    storedSize,
  });
}

/**
 * Helper: convierte una URL pública o data URL en un Blob para subir al provider.
 * Si el input no es una URL válida, devuelve null.
 */
async function urlOrDataUrlToBlob(input: string): Promise<{ blob: Blob; filename: string } | null> {
  // data URL
  if (input.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(input);
    if (!match) return null;
    const mime = match[1];
    const b64 = match[2];
    const buf = Buffer.from(b64, "base64");
    const ext = mime.split("/")[1] ?? "bin";
    return { blob: new Blob([buf], { type: mime }), filename: `ref-${Date.now()}.${ext}` };
  }
  // http/https URL
  if (/^https?:\/\//.test(input)) {
    let res: Response;
    try {
      res = await fetch(input, { cache: "no-store" });
    } catch {
      return null;
    }
    if (!res.ok) return null;
    const blob = await res.blob();
    const filename = input.split("/").pop() ?? `ref-${Date.now()}.bin`;
    return { blob, filename };
  }
  return null;
}