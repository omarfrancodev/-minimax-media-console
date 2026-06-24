import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrapper de generación de imágenes.
 * Llama /v1/image_generation.
 */

/**
 * Límite real del provider para el campo `prompt` (en caracteres).
 * El schema Zod permite hasta 8000, pero el provider rechaza con
 * `invalid params, prompt length must be less than 1500`.
 * Lo exponemos para que la UI pueda avisar al usuario antes de enviar.
 */
export const IMAGE_PROMPT_MAX_CHARS = 1500;

export interface ImageGenerateParams {
  prompt: string;
  model?: string;
  aspectRatio?: string;
  n?: number;
  responseFormat?: "url" | "b64_json";
  usePromptOptimizer?: boolean;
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
  const body = {
    model: params.model ?? "image-01",
    prompt: params.prompt,
    aspect_ratio: params.aspectRatio,
    n: params.n ?? 1,
    response_format: params.responseFormat ?? "url",
    prompt_optimizer: params.usePromptOptimizer ?? true,
  };

  const res = await minimaxRequest<ImageProviderResponse>({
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
