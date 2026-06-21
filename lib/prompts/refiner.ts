import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";
import { templateFor, type ModalityKey } from "@/lib/prompts/templates";

/**
 * Refina un prompt crudo en JSON estructurado usando un modelo de texto.
 * Usa M3 con thinking desactivado por defecto para minimizar costo.
 */

export interface RefineParams {
  modality: ModalityKey;
  rawPrompt: string;
  model: string;
  style?: string;
  language?: string;
}

export interface RefineResult {
  ok: boolean;
  data: Record<string, unknown> | null;
  content: string | null;
  usage: Record<string, unknown> | null;
  error: { kind: string; message: string; code: string | number | null } | null;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatCompletionsResponse {
  choices?: Array<{ message?: { content?: string } }>;
  usage?: Record<string, unknown>;
}

function buildMessages(params: RefineParams): ChatMessage[] {
  const system = templateFor(params.modality);
  const styleLine = params.style ? `\nEstilo deseado: ${params.style}` : "";
  const langLine = params.language ? `\nIdioma de salida del prompt: ${params.language}.` : "";
  const user = `Idea del usuario: """${params.rawPrompt}"""${styleLine}${langLine}\nDevuelve el JSON estructurado.`;
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

function extractJson(content: string): Record<string, unknown> | null {
  const trimmed = content.trim();
  // Buscar el primer bloque {...} balanceado.
  const firstBrace = trimmed.indexOf("{");
  if (firstBrace === -1) return null;
  const lastBrace = trimmed.lastIndexOf("}");
  if (lastBrace === -1 || lastBrace <= firstBrace) return null;
  const slice = trimmed.slice(firstBrace, lastBrace + 1);
  try {
    const parsed = JSON.parse(slice);
    if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  return null;
}

export async function refinePrompt(params: RefineParams): Promise<RefineResult> {
  const messages = buildMessages(params);

  const body = {
    model: params.model,
    messages,
    temperature: 0.6,
    max_completion_tokens: 800,
    response_format: { type: "json_object" },
  };

  const res = await minimaxRequest<ChatCompletionsResponse>({
    endpoint: MINIMAX_ENDPOINTS.chatCompletions,
    method: "POST",
    body,
  });

  if (!res.ok) {
    return {
      ok: false,
      data: null,
      content: null,
      usage: null,
      error: res.error
        ? {
            kind: res.error.kind,
            message: res.error.message,
            code: res.error.code,
          }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  const content = res.data?.choices?.[0]?.message?.content ?? null;
  if (!content) {
    return {
      ok: false,
      data: null,
      content: null,
      usage: res.data?.usage ?? null,
      error: { kind: "provider_error", message: "Sin contenido en la respuesta", code: null },
    };
  }

  const json = extractJson(content);
  if (!json) {
    return {
      ok: false,
      data: null,
      content,
      usage: res.data?.usage ?? null,
      error: {
        kind: "validation",
        message: "El modelo no devolvió JSON parseable",
        code: null,
      },
    };
  }

  return {
    ok: true,
    data: json,
    content,
    usage: res.data?.usage ?? null,
    error: null,
  };
}
