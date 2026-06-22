import { describe, it, expect } from "vitest";
import { detectPlaceholderFields } from "@/lib/prompts/refiner";

describe("detectPlaceholderFields", () => {
  it("marca optimized_prompt con '...' como placeholder", () => {
    const json = {
      optimized_prompt: "...",
      negative_prompt: "low quality",
      rationale: "ok",
      parameters: {},
    };
    expect(detectPlaceholderFields(json)).toBe("optimized_prompt");
  });

  it("detecta ellipsis unicode '…' en rationale", () => {
    const json = { optimized_prompt: "real prompt", rationale: "…" };
    expect(detectPlaceholderFields(json)).toBe("rationale");
  });

  it("detecta placeholder en parameters.mood", () => {
    const json = {
      optimized_prompt: "real prompt",
      parameters: { style: "cinematic", mood: "..." },
    };
    expect(detectPlaceholderFields(json)).toBe("parameters.mood");
  });

  it("detecta placeholder tipo [INSERTAR...]", () => {
    const json = { optimized_prompt: "[INSERTAR prompt]" };
    expect(detectPlaceholderFields(json)).toBe("optimized_prompt");
  });

  it("acepta texto real como válido", () => {
    const json = {
      optimized_prompt:
        "A cinematic night shot of a red car, low angle, neon lights reflecting on wet asphalt, 35mm film grain.",
      negative_prompt: "low quality, blurry, watermark",
      rationale: "El usuario pidió un auto rojo cinematográfico, así que priorizamos iluminación y composición.",
      parameters: {
        style: "cinematic",
        lighting: "neon",
        composition: "low angle",
        camera: "35mm",
        mood: "noir",
      },
    };
    expect(detectPlaceholderFields(json)).toBeNull();
  });

  it("ignora campos null o ausentes (no son placeholder)", () => {
    const json = {
      optimized_prompt: "real prompt",
      negative_prompt: null,
      parameters: { mood: null },
    };
    expect(detectPlaceholderFields(json)).toBeNull();
  });
});
