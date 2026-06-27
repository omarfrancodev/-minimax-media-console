/**
 * Validador de `voice_id` según las reglas del OpenAPI de MiniMax:
 *   - Longitud: [8, 256]
 *   - Debe empezar con una letra (a-zA-Z)
 *   - Solo caracteres permitidos: letras, dígitos, guion (-), guion bajo (_)
 *   - No puede terminar en `-` o `_`
 *   - No puede duplicar un voice_id existente
 */

export type VoiceIdValidationError =
  | "too_short"
  | "too_long"
  | "must_start_with_letter"
  | "invalid_characters"
  | "ends_with_separator"
  | "duplicate";

export interface VoiceIdValidationResult {
  ok: boolean;
  error?: VoiceIdValidationError;
  message?: string;
}

const PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

export function validateVoiceId(
  value: string,
  existingIds?: ReadonlyArray<string>,
): VoiceIdValidationResult {
  if (!value || typeof value !== "string") {
    return { ok: false, error: "too_short", message: "voice_id es requerido" };
  }
  // Chequear prefijo y caracteres antes que longitud, para reportar correctamente
  // IDs cortos que además no cumplen el formato.
  if (!/^[a-zA-Z]/.test(value)) {
    return {
      ok: false,
      error: "must_start_with_letter",
      message: "voice_id debe empezar con una letra",
    };
  }
  if (!PATTERN.test(value)) {
    return {
      ok: false,
      error: "invalid_characters",
      message:
        "voice_id solo puede contener letras, dígitos, '-' y '_'",
    };
  }
  if (value.length < 8) {
    return { ok: false, error: "too_short", message: "voice_id debe tener al menos 8 caracteres" };
  }
  if (value.length > 256) {
    return { ok: false, error: "too_long", message: "voice_id debe tener máximo 256 caracteres" };
  }
  if (value.endsWith("-") || value.endsWith("_")) {
    return {
      ok: false,
      error: "ends_with_separator",
      message: "voice_id no puede terminar en '-' o '_'",
    };
  }
  if (existingIds?.includes(value)) {
    return {
      ok: false,
      error: "duplicate",
      message: "voice_id ya existe, elige otro",
    };
  }
  return { ok: true };
}