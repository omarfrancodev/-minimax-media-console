import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrapper para /v1/music_generation.
 * La respuesta puede incluir una URL de audio o un buffer hex/base64.
 */

export interface MusicGenerateParams {
  prompt: string;
  lyrics?: string;
  model?: string;
}

export interface MusicGenerateResult {
  ok: boolean;
  audioUrl?: string;
  audioBuffer?: Buffer;
  mimeType?: string;
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
}

interface MusicResponse {
  data?: {
    audio?: string;
    audio_url?: string;
    audio_hex?: string;
    audio_base64?: string;
  };
  audio?: string;
  audio_url?: string;
  audio_hex?: string;
  audio_base64?: string;
  base_resp?: { status_code?: number; status_msg?: string };
}

function looksLikeHex(s: string): boolean {
  return /^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0;
}

function decodeAudio(value: string): Buffer {
  if (looksLikeHex(value)) return Buffer.from(value, "hex");
  return Buffer.from(value, "base64");
}

export async function generateMusic(params: MusicGenerateParams): Promise<MusicGenerateResult> {
  const body: Record<string, unknown> = {
    model: params.model ?? "music-2.6",
    prompt: params.prompt,
  };
  if (params.lyrics && params.lyrics.trim().length > 0) {
    body.lyrics = params.lyrics;
  }

  const res = await minimaxRequest<MusicResponse>({
    endpoint: MINIMAX_ENDPOINTS.musicGeneration,
    method: "POST",
    body,
  });

  if (!res.ok) {
    return {
      ok: false,
      raw: res.raw,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  const data = (res.data ?? {}) as MusicResponse;
  const audioUrl = data.data?.audio_url ?? data.audio_url ?? null;
  const audioHex = data.data?.audio_hex ?? data.audio_hex ?? null;
  const audioB64 = data.data?.audio_base64 ?? data.audio_base64 ?? null;
  const audioField = data.data?.audio ?? data.audio ?? null;

  if (audioUrl) {
    return {
      ok: true,
      audioUrl,
      raw: res.raw,
      error: null,
    };
  }
  const inlineAudio = audioHex ?? audioField;
  if (inlineAudio) {
    return {
      ok: true,
      audioBuffer: decodeAudio(inlineAudio),
      mimeType: "audio/mpeg",
      raw: res.raw,
      error: null,
    };
  }
  if (audioB64) {
    return {
      ok: true,
      audioBuffer: decodeAudio(audioB64),
      mimeType: "audio/mpeg",
      raw: res.raw,
      error: null,
    };
  }

  return {
    ok: false,
    raw: res.raw,
    error: { kind: "provider_error", message: "No se recibió audio en la respuesta", code: null },
  };
}
