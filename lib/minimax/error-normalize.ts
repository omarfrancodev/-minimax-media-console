import type { MiniMaxError, MiniMaxErrorKind } from "@/lib/minimax/errors";

/**
 * Normaliza un `kind` que llega como string suelto (p.ej. desde un wrapper)
 * a un `MiniMaxErrorKind` válido, evitando errores de tipado.
 */
export function normalizeErrorKind(kind: string | undefined): MiniMaxErrorKind {
  const allowed: MiniMaxErrorKind[] = [
    "auth",
    "quota",
    "rate_limit",
    "validation",
    "safety",
    "model_or_feature_unavailable",
    "provider_error",
    "unknown",
  ];
  if (kind && (allowed as string[]).includes(kind)) return kind as MiniMaxErrorKind;
  return "unknown";
}

/**
 * Construye un MiniMaxError a partir de un error "parcial" o normalizado.
 */
export function buildErrorFromPartial(input: {
  kind: string | undefined;
  code: string | number | null | undefined;
  message: string;
  httpStatus: number;
  retriable?: boolean;
}): MiniMaxError {
  return {
    kind: normalizeErrorKind(input.kind),
    code: input.code ?? null,
    message: input.message,
    httpStatus: input.httpStatus,
    retriable: input.retriable ?? false,
  };
}
