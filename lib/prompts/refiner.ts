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

  // Presupuesto para la salida del modelo.
  //
  // MiniMax-M3 puede consumir cientos de tokens en `reasoning_tokens`
  // antes de empezar a producir texto. Con `max_completion_tokens: 800`
  // observado en producción, el modelo agota el budget durante el
  // razonamiento y devuelve un JSON esqueleto con "..." como valor
  // (ej. `optimized_prompt: "..."`).
  //
  // Subimos a 2000 para dejar margen real para el JSON estructurado
  // aún cuando M3 gaste ~700 tokens pensando.
  const body = {
    model: params.model,
    messages,
    temperature: 0.6,
    max_completion_tokens: 2000,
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

  // Defensa en profundidad: si el modelo agotó el budget y devolvió
  // placeholders ("...", "…", "[...]") en campos críticos, los
  // descartamos como validación en vez de pasarlos al UI.
  const placeholder = detectPlaceholderFields(json);
  if (placeholder) {
    return {
      ok: false,
      data: json,
      content,
      usage: res.data?.usage ?? null,
      error: {
        kind: "validation",
        message: `El modelo devolvió un placeholder (${placeholder}) en lugar de contenido real. Reintenta con otro modelo o un input más breve.`,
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

/**
 * Detecta valores placeholder ("...", "…", "[...]", "TBD", etc.) en los
 * campos de string del JSON refinado.
 *
 * Devuelve el nombre del primer campo afectado, o null si todos los
 * campos contienen texto real.
 */
export function detectPlaceholderFields(json: Record<string, unknown>): string | null {
  const PLACEHOLDER_RE = /^(?:\.{3}|…|\[\s*(?:insertar|tbd|to\s*do|todo|xxx|n\/a|placeholder)[^\]]*\]|tbd)$/i;
  const TRIVIAL_RE = /^[\s.…\-_]+$/;

  const isPlaceholder = (v: unknown): boolean => {
    if (typeof v !== "string") return false;
    const trimmed = v.trim();
    if (!trimmed) return false; // null-equivalent (ausencia) no es placeholder
    if (PLACEHOLDER_RE.test(trimmed)) return true;
    if (TRIVIAL_RE.test(trimmed)) return true;
    return false;
  };

  const topLevel = ["optimized_prompt", "negative_prompt", "rationale"] as const;
  for (const key of topLevel) {
    if (isPlaceholder(json[key])) return key;
  }

  const parameters = json.parameters;
  if (parameters && typeof parameters === "object") {
    for (const [k, v] of Object.entries(parameters as Record<string, unknown>)) {
      if (isPlaceholder(v)) return `parameters.${k}`;
    }
  }

  return null;
}
