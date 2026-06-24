import { describe, it, expect } from "vitest";
import { estimateCostUsd } from "@/lib/usage/estimator";

describe("estimateCostUsd", () => {
  it("estima imagen por unidad", () => {
    const cost = estimateCostUsd({ modality: "image", model: "image-01", units: 2 });
    expect(cost).toBeCloseTo(0.007, 4);
  });

  it("estima TTS por millón de caracteres", () => {
    const cost = estimateCostUsd({
      modality: "speech",
      model: "speech-2.8-turbo",
      characters: 1000,
    });
    expect(cost).toBeCloseTo(0.06, 4);
  });

  it("estima video por combination key", () => {
    const cost = estimateCostUsd({
      modality: "video",
      model: "MiniMax-Hailuo-2.3-Fast",
      extra: { resolution: "768P", duration: 6 },
    });
    expect(cost).toBe(0.19);
  });

  it("devuelve null si no hay entrada de pricing", () => {
    const cost = estimateCostUsd({ modality: "image", model: "no-existe" });
    expect(cost).toBeNull();
  });
});
