import { NextResponse } from "next/server";
import { imageGenerateRequestSchema } from "@/lib/minimax/schemas";
import { generateImage } from "@/lib/minimax/image";
import { createGeneration, updateGeneration } from "@/lib/usage/tracker";
import { downloadRemoteToStorage } from "@/lib/storage/download";
import { hasApiKey } from "@/lib/env";
import { buildErrorFromPartial } from "@/lib/minimax/error-normalize";
import { resolvePrompt } from "@/lib/prompts/extract-refined";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

  const finalPrompt = resolvePrompt({
    prompt: parsed.data.prompt,
    refinedPrompt: parsed.data.refinedPrompt,
  });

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
    },
  });

  const result = await generateImage({
    prompt: finalPrompt,
    model: parsed.data.model,
    aspectRatio: parsed.data.aspectRatio,
    n: parsed.data.n,
    responseFormat: parsed.data.responseFormat,
    usePromptOptimizer: parsed.data.usePromptOptimizer,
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
    } else {
      console.warn(`[image/generate] storage failed: ${downloaded.error}`);
    }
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
