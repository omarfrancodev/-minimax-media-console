import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { uploadFileToProvider } from "@/lib/minimax/files";
import { cloneVoice } from "@/lib/minimax/voices";
import { validateVoiceId } from "@/lib/minimax/voice-validation";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VOICE_TTL_HOURS = 168;

/**
 * POST /api/minimax/speech/voice/clone
 *
 * multipart/form-data con:
 *   - file: audio sample (mp3/m4a/wav, 10s-5min, <=20MB)
 *   - voiceId: id único para la voz
 *   - model: speech-2.8-hd | speech-2.8-turbo | ...
 *   - text (opcional): texto de preview
 *   - languageBoost (opcional): "Spanish", "English", "auto", etc.
 *
 * Flujo:
 *   1. Subir audio a /v1/files/upload (purpose=voice_clone) → file_id.
 *   2. POST /v1/voice_clone con file_id + voice_id + model.
 *   3. Persistir en ClonedVoice con expiresAt = now + 168h.
 */
export async function POST(req: Request) {
  if (!hasApiKey()) {
    return NextResponse.json(
      { ok: false, error: { kind: "auth", message: "API key no configurada" } },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "multipart/form-data requerido" } },
      { status: 400 },
    );
  }

  const file = form.get("file");
  const voiceId = form.get("voiceId");
  const model = form.get("model");
  const text = form.get("text");
  const languageBoost = form.get("languageBoost");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "campo 'file' requerido" } },
      { status: 400 },
    );
  }
  if (typeof voiceId !== "string" || typeof model !== "string") {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "validation",
          message: "voiceId y model son requeridos",
        },
      },
      { status: 400 },
    );
  }

  // Validar voiceId
  const existing = await prisma.clonedVoice.findMany({
    where: { status: { in: ["active", "expired"] } },
    select: { voiceId: true },
  });
  const validation = validateVoiceId(voiceId, existing.map((e) => e.voiceId));
  if (!validation.ok) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: validation.message } },
      { status: 400 },
    );
  }

  // Validar tamaño
  if (file.size > 20 * 1024 * 1024) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "Audio > 20MB" } },
      { status: 400 },
    );
  }

  // Paso 1: subir audio a provider
  const uploaded = await uploadFileToProvider({
    file,
    filename: file.name || "clone-sample.mp3",
    purpose: "voice_clone",
  });
  if (!uploaded.ok || uploaded.fileId === undefined) {
    return NextResponse.json(
      { ok: false, error: uploaded.error ?? { kind: "provider_error", message: "upload failed" } },
      { status: 502 },
    );
  }

  // Paso 2: clone
  const cloned = await cloneVoice({
    fileId: uploaded.fileId,
    voiceId,
    model,
    text: typeof text === "string" && text.length > 0 ? text : undefined,
    languageBoost:
      typeof languageBoost === "string" && languageBoost.length > 0 ? languageBoost : undefined,
  });

  if (!cloned.ok) {
    return NextResponse.json({ ok: false, error: cloned.error }, { status: 502 });
  }

  // Paso 3: persistir en ClonedVoice
  const expiresAt = new Date(Date.now() + VOICE_TTL_HOURS * 60 * 60 * 1000);
  const record = await prisma.clonedVoice.create({
    data: {
      voiceId,
      kind: "clone",
      model,
      status: "active",
      sourceFileId: uploaded.fileId,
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
      demoAudio: cloned.demoAudio,
      usageCharacters: cloned.usageCharacters,
    },
  });
}