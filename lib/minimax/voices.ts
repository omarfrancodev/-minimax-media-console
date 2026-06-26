import "server-only";
import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrappers sobre endpoints de voice management y voice cloning.
 *
 * Endpoints:
 *   - POST /v1/voice_clone
 *   - POST /v1/voice_design
 *   - (futuro) GET /v1/voice/clone/list
 */

export interface CloneVoiceParams {
  fileId: number;
  voiceId: string;
  model: string;
  text?: string;
  languageBoost?: string;
  textValidation?: string;
  accuracy?: number;
  needNoiseReduction?: boolean;
  needVolumeNormalization?: boolean;
  aigcWatermark?: boolean;
}

export interface CloneVoiceResult {
  ok: boolean;
  voiceId?: string;
  demoAudio?: string;
  inputSensitive?: number;
  inputSensitiveType?: number;
  usageCharacters?: number;
  error?: { kind: string; message: string; code: string | number | null };
}

interface CloneVoiceResponse {
  input_sensitive?: boolean | number;
  input_sensitive_type?: number;
  demo_audio?: string;
  extra_info?: { usage_characters?: number };
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function cloneVoice(params: CloneVoiceParams): Promise<CloneVoiceResult> {
  const body: Record<string, unknown> = {
    file_id: params.fileId,
    voice_id: params.voiceId,
    model: params.model,
  };
  if (params.text) {
    body.text = params.text;
  }
  if (params.languageBoost) {
    body.language_boost = params.languageBoost;
  }
  if (params.textValidation) {
    body.text_validation = params.textValidation;
  }
  if (params.accuracy !== undefined) {
    body.accuracy = params.accuracy;
  }
  if (params.needNoiseReduction !== undefined) {
    body.need_noise_reduction = params.needNoiseReduction;
  }
  if (params.needVolumeNormalization !== undefined) {
    body.need_volume_normalization = params.needVolumeNormalization;
  }
  if (params.aigcWatermark !== undefined) {
    body.aigc_watermark = params.aigcWatermark;
  }

  const res = await minimaxRequest<CloneVoiceResponse>({
    endpoint: MINIMAX_ENDPOINTS.voiceClone,
    method: "POST",
    body,
  });

  if (!res.ok) {
    return {
      ok: false,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  const data = (res.data ?? {}) as CloneVoiceResponse;
  return {
    ok: true,
    voiceId: params.voiceId,
    demoAudio: data.demo_audio,
    inputSensitive: typeof data.input_sensitive === "number" ? data.input_sensitive : undefined,
    inputSensitiveType: data.input_sensitive_type,
    usageCharacters: data.extra_info?.usage_characters,
  };
}

export interface DesignVoiceParams {
  prompt: string;
  previewText: string;
  voiceId?: string;
}

export interface DesignVoiceResult {
  ok: boolean;
  voiceId?: string;
  trialAudio?: string; // hex-encoded
  error?: { kind: string; message: string; code: string | number | null };
}

interface DesignVoiceResponse {
  voice_id?: string;
  trial_audio?: string;
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function designVoice(params: DesignVoiceParams): Promise<DesignVoiceResult> {
  const body: Record<string, unknown> = {
    prompt: params.prompt,
    preview_text: params.previewText,
  };
  if (params.voiceId) {
    body.voice_id = params.voiceId;
  }

  const res = await minimaxRequest<DesignVoiceResponse>({
    endpoint: MINIMAX_ENDPOINTS.voiceDesign,
    method: "POST",
    body,
  });

  if (!res.ok) {
    return {
      ok: false,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  const data = (res.data ?? {}) as DesignVoiceResponse;
  return {
    ok: true,
    voiceId: data.voice_id,
    trialAudio: data.trial_audio,
  };
}

/**
 * Decodifica audio hex a Buffer.
 */
export function decodeHexAudio(hex: string): Buffer {
  return Buffer.from(hex, "hex");
}

/**
 * Lista hardcoded de system voices (los más comunes).
 * En el futuro se puede complementar con GET /v1/voice/clone/list.
 */
export interface SystemVoice {
  voiceId: string;
  name: string;
  language: string;
  gender?: "male" | "female" | "neutral";
}

export const SYSTEM_VOICES_SEED: ReadonlyArray<SystemVoice> = [
  { voiceId: "English_expressive_narrator", name: "English Expressive Narrator", language: "en", gender: "male" },
  { voiceId: "English_radiant_girl", name: "English Radiant Girl", language: "en", gender: "female" },
  { voiceId: "English_gentleman", name: "English Gentleman", language: "en", gender: "male" },
  { voiceId: "Spanish_serene_woman", name: "Spanish Serene Woman", language: "es", gender: "female" },
  { voiceId: "Spanish_narrator_male", name: "Spanish Narrator Male", language: "es", gender: "male" },
];