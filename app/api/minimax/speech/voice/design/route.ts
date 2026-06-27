import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { designVoice, decodeHexAudio } from "@/lib/minimax/voices";
import { validateVoiceId } from "@/lib/minimax/voice-validation";
import { writeBinary } from "@/lib/storage/local-files";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VOICE_TTL_HOURS = 168;

const bodySchema = z.object({
  prompt: z.string().min(1).max(2000),
  previewText: z.string().min(1).max(500),
  voiceId: z.string().optional(),
  model: z.string().min(1).default("speech-02-hd"),
});

/**
 * POST /api/minimax/speech/voice/design
 *
 * Body JSON:
 *   - prompt: descripción de la voz.
 *   - previewText: texto que se sintetiza como preview.
 *   - voiceId (opcional): id custom para la voz.
 *
 * Flujo:
 *   1. POST /v1/voice_design → voice_id + trial_audio (hex).
 *   2. Decodifica trial_audio → guarda en storage local.
 *   3. Persistir en ClonedVoice.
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

  // Validar voiceId si fue provisto
  if (parsed.data.voiceId) {
    const existing = await prisma.clonedVoice.findMany({
      where: { status: { in: ["active", "expired"] } },
      select: { voiceId: true },
    });
    const validation = validateVoiceId(parsed.data.voiceId, existing.map((e) => e.voiceId));
    if (!validation.ok) {
      return NextResponse.json(
        { ok: false, error: { kind: "validation", message: validation.message } },
        { status: 400 },
      );
    }
  }

  const result = await designVoice({
    prompt: parsed.data.prompt,
    previewText: parsed.data.previewText,
    voiceId: parsed.data.voiceId,
  });

  if (!result.ok || !result.voiceId) {
    return NextResponse.json(
      { ok: false, error: result.error ?? { kind: "provider_error", message: "no voice_id" } },
      { status: 502 },
    );
  }

  // Guardar preview audio local
  let previewLocalPath: string | null = null;
  if (result.trialAudio) {
    try {
      const buf = decodeHexAudio(result.trialAudio);
      const written = await writeBinary({
        purpose: "audio",
        data: buf,
        extension: "mp3",
        filenameHint: `voice-design-${result.voiceId}`,
      });
      previewLocalPath = written.relativePath;
    } catch (e) {
      console.warn("[voice/design] preview save failed:", e);
    }
  }

  const expiresAt = new Date(Date.now() + VOICE_TTL_HOURS * 60 * 60 * 1000);
  const record = await prisma.clonedVoice.create({
    data: {
      voiceId: result.voiceId,
      kind: "design",
      model: parsed.data.model,
      status: "active",
      previewLocalPath,
      expiresAt,
    },
  });

  return NextResponse.json({
    ok: true,
    data: {
      id: record.id,
      voiceId: record.voiceId,
      model: record.model,
      kind: record.kind,
      expiresAt: record.expiresAt.toISOString(),
      previewLocalPath,
    },
  });
}