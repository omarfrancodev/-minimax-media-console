import { NextResponse } from "next/server";
import { speechGenerateRequestSchema } from "@/lib/minimax/schemas";
import { generateSpeech } from "@/lib/minimax/speech";
import { createGeneration, updateGeneration } from "@/lib/usage/tracker";
import { writeBinary } from "@/lib/storage/local-files";
import { hasApiKey } from "@/lib/env";
import { buildErrorFromPartial } from "@/lib/minimax/error-normalize";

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

  const parsed = speechGenerateRequestSchema.safeParse(body);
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

  const generation = await createGeneration({
    modality: "speech",
    model: parsed.data.model,
    endpoint: "/v1/t2a_v2",
    status: "running",
    title: `TTS · ${parsed.data.voiceId}`,
    inputSummary: parsed.data.text.slice(0, 200),
    prompt: parsed.data.text.slice(0, 2000),
    params: {
      voiceId: parsed.data.voiceId,
      format: parsed.data.format,
      speed: parsed.data.speed,
      volume: parsed.data.volume,
      pitch: parsed.data.pitch,
    },
  });

  const result = await generateSpeech(parsed.data);

  if (!result.ok || !result.audio) {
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

  const written = await writeBinary({
    purpose: "audio",
    data: result.audio,
    extension: parsed.data.format,
    filenameHint: parsed.data.voiceId,
  });

  // Registrar el output en LocalFile para que aparezca en /files/manage.
  const { recordLocalOutput } = await import("@/lib/storage/record-output");
  await recordLocalOutput({
    purpose: "audio",
    localPath: written.relativePath,
    originalName: written.relativePath.split("/").pop() ?? null,
    mimeType: mimeFor(parsed.data.format),
    sizeBytes: written.sizeBytes,
    source: "minimax-output",
  });

  const usageRecord: Record<string, unknown> = { characters: result.characters };
  if (result.usage) {
    Object.assign(usageRecord, result.usage);
  }

  await updateGeneration({
    id: generation.id,
    status: "completed",
    outputPath: written.relativePath,
    outputMimeType: mimeFor(parsed.data.format),
    usage: usageRecord,
    rawResponse: { sizeBytes: result.audio.length },
    estimateCostParams: {
      modality: "speech",
      model: parsed.data.model,
    },
    estimateCostCharacters: result.characters,
  });

  return NextResponse.json({
    ok: true,
    generationId: generation.id,
    audio: {
      localPath: written.relativePath,
      sizeBytes: written.sizeBytes,
      format: parsed.data.format,
      characters: result.characters,
    },
  });
}

function mimeFor(format: string): string {
  switch (format) {
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "pcm":
      return "audio/pcm";
    case "flac":
      return "audio/flac";
    default:
      return "application/octet-stream";
  }
}
