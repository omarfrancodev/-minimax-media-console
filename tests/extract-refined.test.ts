import { describe, it, expect } from "vitest";
import { extractRefinedPrompt, resolvePrompt } from "@/lib/prompts/extract-refined";

const VALID_REFINE_JSON = `{
  "optimized_prompt": "Cinematic photograph of a solitary woman draped in a flowing crimson silk dress walking down a rain-soaked alleyway at night, wet asphalt reflecting neon, moody chiaroscuro lighting, 35mm film grain, anamorphic flares.",
  "negative_prompt": "low quality, blurry, cartoon, watermark, text",
  "rationale": "Se eligió una escena urbana nocturna con neón rojo para materializar la idea abstracta de rojo en la noche.",
  "parameters": {
    "style": "cinematic neo-noir photography",
    "lighting": "dramatic chiaroscuro with single red neon source",
    "composition": "rule of thirds, subject on left third",
    "camera": "35mm prime lens, f/1.8, subtle lens flare",
    "mood": "mysterious, melancholic"
  }
}`;

describe("extractRefinedPrompt", () => {
  it("extrae optimized_prompt cuando el input es JSON del refiner", () => {
    const result = extractRefinedPrompt(VALID_REFINE_JSON);
    expect(result.wasStructured).toBe(true);
    expect(result.optimizedPrompt).toMatch(/^Cinematic photograph of a solitary woman/);
    expect(result.optimizedPrompt).not.toContain("rationale");
    expect(result.optimizedPrompt).not.toContain("parameters");
    expect(result.negativePrompt).toBe("low quality, blurry, cartoon, watermark, text");
  });

  it("pasa texto libre tal cual cuando no es JSON", () => {
    const result = extractRefinedPrompt("Una ciudad futurista al atardecer, estilo cyberpunk");
    expect(result.wasStructured).toBe(false);
    expect(result.optimizedPrompt).toBe("Una ciudad futurista al atardecer, estilo cyberpunk");
    expect(result.negativePrompt).toBeUndefined();
  });

  it("cae a texto libre cuando el JSON es inválido", () => {
    const broken = '{ "optimized_prompt": "hola", "rationale": "faltó cerrar';
    const result = extractRefinedPrompt(broken);
    expect(result.wasStructured).toBe(false);
    expect(result.optimizedPrompt).toBe(broken);
  });

  it("cae a texto libre cuando el JSON no cumple el schema del refiner", () => {
    const wrongSchema = '{"foo": "bar", "baz": 42}';
    const result = extractRefinedPrompt(wrongSchema);
    expect(result.wasStructured).toBe(false);
    expect(result.optimizedPrompt).toBe(wrongSchema);
  });

  it("trimea espacios al inicio y final", () => {
    const result = extractRefinedPrompt(`   ${VALID_REFINE_JSON}   `);
    expect(result.wasStructured).toBe(true);
    expect(result.optimizedPrompt).toMatch(/^Cinematic photograph/);
  });

  it("maneja string vacío devolviendo optimizedPrompt vacío", () => {
    expect(extractRefinedPrompt("")).toEqual({
      optimizedPrompt: "",
      wasStructured: false,
    });
    expect(extractRefinedPrompt("   ")).toEqual({
      optimizedPrompt: "",
      wasStructured: false,
    });
    expect(extractRefinedPrompt(null)).toEqual({
      optimizedPrompt: "",
      wasStructured: false,
    });
    expect(extractRefinedPrompt(undefined)).toEqual({
      optimizedPrompt: "",
      wasStructured: false,
    });
  });

  it("ignora negative_prompt si viene null o vacío", () => {
    const withNull = `{
      "optimized_prompt": "A red car at night",
      "negative_prompt": null
    }`;
    expect(extractRefinedPrompt(withNull).negativePrompt).toBeUndefined();

    const withEmpty = `{
      "optimized_prompt": "A red car at night",
      "negative_prompt": "   "
    }`;
    expect(extractRefinedPrompt(withEmpty).negativePrompt).toBeUndefined();
  });

  it("ignora optimized_prompt si no aparece la clave (cae a texto libre)", () => {
    const noOptPrompt = '{"rationale": "sin prompt", "parameters": {}}';
    const result = extractRefinedPrompt(noOptPrompt);
    expect(result.wasStructured).toBe(false);
    expect(result.optimizedPrompt).toBe(noOptPrompt);
  });

  it("trimea whitespace dentro del optimized_prompt", () => {
    const padded = `{
      "optimized_prompt": "   padded prompt   "
    }`;
    expect(extractRefinedPrompt(padded).optimizedPrompt).toBe("padded prompt");
  });
});

describe("resolvePrompt", () => {
  it("usa refinedPrompt (extraído) cuando está presente", () => {
    const result = resolvePrompt({
      prompt: "raw prompt",
      refinedPrompt: VALID_REFINE_JSON,
    });
    expect(result).toMatch(/^Cinematic photograph/);
  });

  it("cae a prompt cuando refinedPrompt está ausente", () => {
    expect(resolvePrompt({ prompt: "raw prompt" })).toBe("raw prompt");
  });

  it("cae a prompt cuando refinedPrompt está vacío", () => {
    expect(resolvePrompt({ prompt: "raw prompt", refinedPrompt: "" })).toBe("raw prompt");
    expect(resolvePrompt({ prompt: "raw prompt", refinedPrompt: "   " })).toBe("raw prompt");
  });

  it("si refinedPrompt es JSON malformado, usa el string crudo como refinedPrompt", () => {
    const result = resolvePrompt({
      prompt: "raw prompt",
      refinedPrompt: "{ broken json",
    });
    expect(result).toBe("{ broken json");
  });
});