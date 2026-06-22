/**
 * Normalización de errores de MiniMax.
 * Reglas:
 *   - Mapear códigos a una categoría interna.
 *   - Producir un mensaje accionable para UI.
 *   - Nunca exponer el header Authorization ni secretos.
 */

export type MiniMaxErrorKind =
  | "auth"
  | "quota"
  | "rate_limit"
  | "validation"
  | "safety"
  | "model_or_feature_unavailable"
  | "provider_error"
  | "unknown";

export type MiniMaxErrorCode = string | number | null;

export interface MiniMaxError {
  kind: MiniMaxErrorKind;
  code: MiniMaxErrorCode;
  message: string;
  httpStatus: number;
  providerMessage?: string;
  retriable: boolean;
}

interface CodeMapEntry {
  kind: MiniMaxErrorKind;
  retriable: boolean;
  hint: string;
}

const CODE_MAP: Record<string, CodeMapEntry> = {
  "1000": {
    kind: "provider_error",
    retriable: true,
    hint: "Error desconocido del proveedor. Reintenta en unos segundos.",
  },
  "1001": { kind: "provider_error", retriable: true, hint: "Timeout de la petición. Reintenta." },
  "1002": {
    kind: "rate_limit",
    retriable: true,
    hint: "Rate limit alcanzado. Espera unos segundos y reintenta.",
  },
  "1004": {
    kind: "auth",
    retriable: false,
    hint: "No autorizado: revisa MINIMAX_API_KEY o si la Subscription Key está activa.",
  },
  "1008": {
    kind: "quota",
    retriable: false,
    hint: "Saldo/cuota insuficiente: revisa usage bar en consola o compra Credits.",
  },
  "1026": {
    kind: "safety",
    retriable: false,
    hint: "Entrada marcada como sensible por seguridad. Ajusta el prompt.",
  },
  "1027": {
    kind: "safety",
    retriable: false,
    hint: "Salida bloqueada por seguridad. Ajusta el prompt.",
  },
  "1039": {
    kind: "validation",
    retriable: false,
    hint: "Límite de tokens excedido. Reduce la entrada o max_completion_tokens.",
  },
  "1041": {
    kind: "rate_limit",
    retriable: true,
    hint: "Límite de conexiones concurrentes alcanzado.",
  },
  "1042": {
    kind: "validation",
    retriable: false,
    hint: "Ratio de caracteres invisibles demasiado alto.",
  },
  "2013": {
    kind: "validation",
    retriable: false,
    hint: "Parámetros inválidos. Revisa payload y modelo seleccionado.",
  },
  "20132": { kind: "validation", retriable: false, hint: "Samples o voice_id inválidos." },
  "2037": { kind: "validation", retriable: false, hint: "Duración de voz fuera de rango." },
  "2039": { kind: "validation", retriable: false, hint: "voice_id duplicado." },
  "2042": {
    kind: "model_or_feature_unavailable",
    retriable: false,
    hint: "Sin acceso a este voice_id. Prueba con otro.",
  },
  "2045": { kind: "rate_limit", retriable: true, hint: "Rate growth limit. Reduce concurrencia." },
};

export function classifyErrorCode(code: MiniMaxErrorCode): CodeMapEntry {
  if (code === null || code === undefined) {
    return { kind: "unknown", retriable: false, hint: "Error desconocido." };
  }
  const key = String(code);
  return (
    CODE_MAP[key] ?? {
      kind: "unknown",
      retriable: false,
      hint: "Error no clasificado. Consulta la documentación de MiniMax.",
    }
  );
}

export function buildMiniMaxError(params: {
  httpStatus: number;
  code?: string | number | null;
  providerMessage?: string;
  fallbackMessage?: string;
}): MiniMaxError {
  const { httpStatus, code, providerMessage, fallbackMessage } = params;
  const cls = classifyErrorCode(code ?? null);
  return {
    kind: cls.kind,
    code: code ?? null,
    message: providerMessage ?? fallbackMessage ?? cls.hint,
    httpStatus,
    providerMessage,
    retriable: cls.retriable,
  };
}

export function userMessage(err: MiniMaxError): string {
  return `${err.message} (${err.code ?? "sin código"})`;
}
