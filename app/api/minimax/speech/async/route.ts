import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSpeechAsyncTask } from "@/lib/minimax/speech";
import { createGeneration } from "@/lib/usage/tracker";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  text: z.string().min(1).max(1_000_000),
  model: z.string().min(1).default("speech-2.8-turbo"),
  voiceId: z.string().min(1),
  format: z.enum(["mp3", "wav", "pcm", "flac"]).default("mp3"),
  speed: z.number().min(0.5).max(2).default(1),
  volume: z.number().min(0).max(10).default(1),
  pitch: z.number().min(-12).max(12).default(0),
  languageBoost: z.string().optional(),
  subtitleEnable: z.boolean().default(false),
  subtitleType: z.enum(["sentence", "word", "word_streaming"]).default("sentence"),
});

/**
 * POST /api/minimax/speech/async
 * Crea una tarea async long-form TTS (hasta 1M chars).
 * Persiste Generation con asyncTaskId para tracking.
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

  const parsed = bodySchema.safeParse(body);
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

  const result = await createSpeechAsyncTask({
    text: parsed.data.text,
    model: parsed.data.model,
    voiceId: parsed.data.voiceId,
    format: parsed.data.format,
    speed: parsed.data.speed,
    volume: parsed.data.volume,
    pitch: parsed.data.pitch,
    languageBoost: parsed.data.languageBoost,
    subtitleEnable: parsed.data.subtitleEnable,
    subtitleType: parsed.data.subtitleType,
  });

  if (!result.ok || !result.taskId) {
    return NextResponse.json(
      { ok: false, error: result.error ?? { kind: "provider_error", message: "no taskId" } },
      { status: 502 },
    );
  }

  const generation = await createGeneration({
    modality: "speech",
    model: parsed.data.model,
    endpoint: "/v1/t2a_async",
    status: "running",
    title: `Async TTS (${parsed.data.text.length} chars)`,
    inputSummary: parsed.data.text.slice(0, 200),
    prompt: parsed.data.text.slice(0, 1000),
    params: {
      voiceId: parsed.data.voiceId,
      format: parsed.data.format,
      languageBoost: parsed.data.languageBoost,
      subtitleEnable: parsed.data.subtitleEnable,
    },
  });

  await prisma.generation.update({
    where: { id: generation.id },
    data: { asyncTaskId: result.taskId, sourceKind: "async" },
  });

  return NextResponse.json({
    ok: true,
    data: {
      generationId: generation.id,
      taskId: result.taskId,
    },
  });
}