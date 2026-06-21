import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrapper TTS síncrono (t2a_v2).
 * La respuesta puede venir como hex string o base64 en JSON.
 */

export interface SpeechGenerateParams {
  text: string;
  model?: string;
  voiceId: string;
  format?: "mp3" | "wav" | "pcm" | "flac";
  speed?: number;
  volume?: number;
  pitch?: number;
}

export interface SpeechGenerateResult {
  ok: boolean;
  audio?: Buffer;
  format?: string;
  characters?: number;
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
  usage: Record<string, unknown> | null;
}

interface TtsResponse {
  data?: {
    audio?: string;
    audio_hex?: string;
    audio_base64?: string;
  };
  audio?: string;
  audio_hex?: string;
  audio_base64?: string;
  base_resp?: { status_code?: number; status_msg?: string };
  usage_characters?: number;
  extra_info?: { usage_characters?: number };
  usage?: Record<string, unknown>;
}

function pickAudioField(parsed: TtsResponse): { value: string | null; isHex: boolean } {
  if (parsed.data?.audio_hex) return { value: parsed.data.audio_hex, isHex: true };
  if (parsed.data?.audio_base64) return { value: parsed.data.audio_base64, isHex: false };
  if (parsed.data?.audio) return { value: parsed.data.audio, isHex: true };
  if (parsed.audio_hex) return { value: parsed.audio_hex, isHex: true };
  if (parsed.audio_base64) return { value: parsed.audio_base64, isHex: false };
  if (parsed.audio) return { value: parsed.audio, isHex: true };
  return { value: null, isHex: true };
}

function looksLikeHex(s: string): boolean {
  return /^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0;
}

function decodeAudio(value: string, isHex: boolean): Buffer {
  if (isHex || looksLikeHex(value)) {
    return Buffer.from(value, "hex");
  }
  return Buffer.from(value, "base64");
}

export async function generateSpeech(params: SpeechGenerateParams): Promise<SpeechGenerateResult> {
  const body = {
    model: params.model ?? "speech-2.8-turbo",
    text: params.text,
    voice_setting: {
      voice_id: params.voiceId,
      speed: params.speed ?? 1,
      vol: params.volume ?? 1,
      pitch: params.pitch ?? 0,
    },
    audio_setting: {
      format: params.format ?? "mp3",
      sample_rate: 32000,
    },
  };

  const res = await minimaxRequest<TtsResponse>({
    endpoint: MINIMAX_ENDPOINTS.t2aV2,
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
      usage: null,
    };
  }

  const data = (res.data ?? {}) as TtsResponse;
  const audioField = pickAudioField(data);

  if (!audioField.value) {
    return {
      ok: false,
      raw: res.raw,
      error: { kind: "provider_error", message: "No se recibió audio en la respuesta", code: null },
      usage: data.usage ?? null,
    };
  }

  return {
    ok: true,
    audio: decodeAudio(audioField.value, audioField.isHex),
    format: params.format ?? "mp3",
    characters: data.usage_characters ?? data.extra_info?.usage_characters ?? params.text.length,
    raw: res.raw,
    error: null,
    usage: data.usage ?? null,
  };
}
