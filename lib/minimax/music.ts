import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrappers para /v1/music_generation y /v1/lyrics_generation.
 *
 * Modelos soportados:
 *   - music-2.6 (recomendado): text-to-music con lyrics opcionales.
 *   - music-cover: cover desde audio de referencia.
 *   - music-2.6-free / music-cover-free: versiones free-tier.
 */

export interface MusicGenerateParams {
  prompt: string;
  lyrics?: string;
  model?: string;
  referenceAudioFileId?: number;
  referenceAudioUrl?: string;
  isInstrumental?: boolean;
  lyricsOptimizer?: boolean;
  audioSetting?: {
    sampleRate?: 16000 | 24000 | 32000 | 44100;
    bitrate?: 32000 | 64000 | 128000 | 256000;
    format?: "mp3" | "wav" | "pcm";
  };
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
  if (params.referenceAudioFileId !== undefined) {
    body.audio_file_id = params.referenceAudioFileId;
  } else if (params.referenceAudioUrl) {
    body.audio_url = params.referenceAudioUrl;
  }
  if (params.isInstrumental !== undefined) {
    body.is_instrumental = params.isInstrumental;
  }
  if (params.lyricsOptimizer !== undefined) {
    body.lyrics_optimizer = params.lyricsOptimizer;
  }
  if (params.audioSetting) {
    body.audio_setting = {
      ...(params.audioSetting.sampleRate && { sample_rate: params.audioSetting.sampleRate }),
      ...(params.audioSetting.bitrate && { bitrate: params.audioSetting.bitrate }),
      ...(params.audioSetting.format && { format: params.audioSetting.format }),
    };
  }
  body.output_format = "hex";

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
    return { ok: true, audioUrl, raw: res.raw, error: null };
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

/* -------------------------------------------------------------------------
 * Lyrics generation
 * ------------------------------------------------------------------------- */

export interface LyricsGenerateParams {
  prompt: string;
  model?: string;
  structure?: string[];
}

export interface LyricsGenerateResult {
  ok: boolean;
  lyrics?: string;
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
}

interface LyricsResponse {
  data?: { lyrics?: string; text?: string };
  lyrics?: string;
  text?: string;
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function generateLyrics(
  params: LyricsGenerateParams,
): Promise<LyricsGenerateResult> {
  const body: Record<string, unknown> = {
    prompt: params.prompt,
    model: params.model ?? "MiniMax-M3",
  };
  if (params.structure && params.structure.length > 0) {
    body.structure = params.structure;
  }

  const res = await minimaxRequest<LyricsResponse>({
    endpoint: "/v1/lyrics_generation",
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

  const data = (res.data ?? {}) as LyricsResponse;
  return {
    ok: true,
    lyrics: data.data?.lyrics ?? data.data?.text ?? data.lyrics ?? data.text,
    raw: res.raw,
    error: null,
  };
}