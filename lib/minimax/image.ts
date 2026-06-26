import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrapper de generación de imágenes.
 * Llama /v1/image_generation.
 *
 * Soporta text-to-image y image-to-image (con subject_reference).
 */

/**
 * Límite real del provider para el campo `prompt` (en caracteres).
 * El schema Zod permite hasta 8000, pero el provider rechaza con
 * `invalid params, prompt length must be less than 1500`.
 * Lo exponemos para que la UI pueda avisar al usuario antes de enviar.
 */
export const IMAGE_PROMPT_MAX_CHARS = 1500;

/**
 * Subject reference para image-to-image.
 *
 * Reglas del provider (v1):
 *   - type solo soporta "character" (retrato).
 *   - imageFile: URL pública o base64 data URL.
 *   - Imagen: JPG/JPEG/PNG, max 10MB.
 *   - Hasta 3 refs por request.
 */
export interface SubjectReference {
  type: "character";
  /** URL pública, file_id del provider, o data URL base64. */
  imageFile: string;
}

export interface ImageGenerateParams {
  prompt: string;
  model?: string;
  aspectRatio?: string;
  n?: number;
  responseFormat?: "url" | "b64_json";
  usePromptOptimizer?: boolean;
  width?: number;
  height?: number;
  seed?: number;
  subjectReferences?: SubjectReference[];
}

export interface ImageOutputItem {
  url?: string;
  b64Json?: string;
}

export interface ImageGenerateResult {
  ok: boolean;
  outputs: ImageOutputItem[];
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
  usage: Record<string, unknown> | null;
}

interface ImageProviderResponse {
  data?: {
    image_urls?: string[];
    images?: string[];
    image_base64?: string[];
  };
  image_urls?: string[];
  images?: string[];
  base_resp?: { status_code?: number; status_msg?: string };
  usage?: Record<string, unknown>;
}

function extractOutputs(parsed: ImageProviderResponse): ImageOutputItem[] {
  const candidates =
    parsed.data?.image_urls ?? parsed.data?.images ?? parsed.image_urls ?? parsed.images ?? [];
  if (candidates.length > 0) {
    return candidates.map((u) => ({ url: u }));
  }
  const b64 = parsed.data?.image_base64 ?? [];
  return b64.map((b) => ({ b64Json: b }));
}

export async function generateImage(params: ImageGenerateParams): Promise<ImageGenerateResult> {
  const body: Record<string, unknown> = {
    model: params.model ?? "image-01",
    prompt: params.prompt,
    aspect_ratio: params.aspectRatio,
    n: params.n ?? 1,
    response_format: params.responseFormat ?? "url",
    prompt_optimizer: params.usePromptOptimizer ?? true,
  };

  if (params.width !== undefined && params.height !== undefined) {
    body.width = params.width;
    body.height = params.height;
  }

  if (params.seed !== undefined) {
    body.seed = params.seed;
  }

  if (params.subjectReferences && params.subjectReferences.length > 0) {
    body.subject_reference = params.subjectReferences.map((ref) => ({
      type: ref.type,
      image_file: ref.imageFile,
    }));
  }

  const res = await minimaxRequest({
    endpoint: MINIMAX_ENDPOINTS.imageGeneration,
    method: "POST",
    body,
  });

  if (!res.ok) {
    return {
      ok: false,
      outputs: [],
      raw: res.raw,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
      usage: null,
    };
  }

  const data = (res.data ?? {}) as ImageProviderResponse;
  return {
    ok: true,
    outputs: extractOutputs(data),
    raw: res.raw,
    error: null,
    usage: data.usage ?? null,
  };
}
