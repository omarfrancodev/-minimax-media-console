import { NextResponse } from "next/server";
import { musicGenerateRequestSchema } from "@/lib/minimax/schemas";
import { generateMusic } from "@/lib/minimax/music";
import { createGeneration, updateGeneration } from "@/lib/usage/tracker";
import { downloadRemoteToStorage } from "@/lib/storage/download";
import { writeBinary } from "@/lib/storage/local-files";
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

  const parsed = musicGenerateRequestSchema.safeParse(body);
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
    modality: "music",
    model: parsed.data.model,
    endpoint: "/v1/music_generation",
    status: "running",
    title: parsed.data.prompt.slice(0, 80),
    inputSummary: parsed.data.prompt.slice(0, 200),
    prompt: finalPrompt,
    refinedPrompt: parsed.data.refinedPrompt,
    params: {
      hasLyrics: Boolean(parsed.data.lyrics),
      isInstrumental: parsed.data.isInstrumental,
      referenceAudioFileId: parsed.data.referenceAudioFileId,
      model: parsed.data.model,
    },
  });

  const result = await generateMusic({
    prompt: finalPrompt,
    lyrics: parsed.data.lyrics,
    model: parsed.data.model,
    referenceAudioFileId: parsed.data.referenceAudioFileId,
    referenceAudioUrl: parsed.data.referenceAudioUrl,
    isInstrumental: parsed.data.isInstrumental,
    lyricsOptimizer: parsed.data.lyricsOptimizer,
    audioSetting: parsed.data.audioSetting,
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

  if (result.audioBuffer) {
    const written = await writeBinary({
      purpose: "music",
      data: result.audioBuffer,
      extension: "mp3",
      filenameHint: parsed.data.model,
    });
    storedPath = written.relativePath;
    storedSize = written.sizeBytes;
  } else if (result.audioUrl) {
    const downloaded = await downloadRemoteToStorage({
      url: result.audioUrl,
      purpose: "music",
      extension: "mp3",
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
      purpose: "music",
      localPath: storedPath,
      originalName: storedPath.split("/").pop() ?? null,
      mimeType: "audio/mpeg",
      sizeBytes: storedSize,
      source: "minimax-output",
    });
  }

  await updateGeneration({
    id: generation.id,
    status: "completed",
    outputPath: storedPath ?? undefined,
    outputUrl: result.audioUrl ?? undefined,
    outputMimeType: storedPath ? "audio/mpeg" : undefined,
    rawResponse: result.raw,
    estimateCostParams: { modality: "music", model: parsed.data.model },
  });

  return NextResponse.json({
    ok: true,
    generationId: generation.id,
    audio: {
      localPath: storedPath,
      sizeBytes: storedSize,
      remoteUrl: result.audioUrl ?? null,
    },
  });
}
