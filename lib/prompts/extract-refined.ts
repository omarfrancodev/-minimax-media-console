/**
 * Normaliza el input del usuario cuando usa "Prompt refinado".
 *
 * El usuario puede pegar:
 *  - Un JSON producido por el refiner (cumple promptRefineResponseSchema).
 *    Extraemos `optimized_prompt` para enviar solo el texto útil al provider.
 *  - Texto libre que sobrescribe el prompt crudo. Se pasa tal cual.
 *
 * Esta utilidad es defensiva: nunca lanza. Si el input no parece un JSON del
 * refiner válido, devuelve el string crudo como `optimizedPrompt` para no
 * romper flujos de "refinado manual".
 *
 * El caller sigue siendo responsable de validar el largo final contra el
 * límite del provider (1500 chars en imagen, 2000 en música, 4000 en video).
 */

import { promptRefineResponseSchema } from "@/lib/minimax/schemas";

export interface ExtractedRefinedPrompt {
  /** Texto que efectivamente se enviará al provider como prompt. */
  optimizedPrompt: string;
  /** Negative prompt, presente solo si venía en el JSON y no estaba vacío. */
  negativePrompt?: string;
  /** `true` cuando el input fue parseado como JSON estructurado del refiner. */
  wasStructured: boolean;
}

/**
 * Intenta extraer `{ optimized_prompt, negative_prompt }` de un string que
 * puede ser JSON del refiner o texto libre.
 */
export function extractRefinedPrompt(
  input: string | null | undefined,
): ExtractedRefinedPrompt {
  const raw = (input ?? "").trim();
  if (!raw) return { optimizedPrompt: "", wasStructured: false };

  // Solo intentamos parsear si parece JSON. Texto libre se devuelve tal cual.
  if (!raw.startsWith("{")) {
    return { optimizedPrompt: raw, wasStructured: false };
  }

  const jsonSlice = findBalancedJsonObject(raw);
  if (!jsonSlice) {
    return { optimizedPrompt: raw, wasStructured: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonSlice);
  } catch {
    return { optimizedPrompt: raw, wasStructured: false };
  }

  const validated = promptRefineResponseSchema.safeParse(parsed);
  if (!validated.success) {
    return { optimizedPrompt: raw, wasStructured: false };
  }

  const optimized = validated.data.optimized_prompt.trim();
  const negative = validated.data.negative_prompt?.trim();

  return {
    optimizedPrompt: optimized,
    negativePrompt: negative || undefined,
    wasStructured: true,
  };
}

/**
 * Resuelve el prompt final que debe llegar al provider.
 *
 * Reglas:
 *  - Si `refinedPrompt` está presente y no vacío, se pasa por `extractRefinedPrompt`.
 *    Si era JSON válido del refiner, se usa su `optimized_prompt`. Si era texto
 *    libre (o JSON inválido), se usa el string crudo.
 *  - Si no hay `refinedPrompt`, se usa `prompt` tal cual.
 */
export function resolvePrompt(input: {
  prompt: string;
  refinedPrompt?: string;
}): string {
  const refined = input.refinedPrompt?.trim();
  if (refined) {
    return extractRefinedPrompt(refined).optimizedPrompt;
  }
  return input.prompt;
}

/**
 * Devuelve el substring que contiene el primer objeto JSON balanceado `{...}`
 * dentro de `input`. Si no encuentra un par balanceado, devuelve `null`.
 *
 * Es la misma heurística usada por el refiner para tolerar respuestas del
 * modelo envueltas en markdown o con texto adicional.
 */
function findBalancedJsonObject(input: string): string | null {
  const first = input.indexOf("{");
  if (first === -1) return null;
  const last = input.lastIndexOf("}");
  if (last === -1 || last <= first) return null;
  return input.slice(first, last + 1);
}