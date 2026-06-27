import { describe, it, expect } from "vitest";
import {
  PLAN_CATALOG,
  getPlanCapabilities,
  planAllowsFeature,
  type PlanId,
} from "@/lib/minimax/plans";

describe("PLAN_CATALOG", () => {
  it("Plus tiene cuota de video = 0", () => {
    expect(PLAN_CATALOG.plus.dailyVideoQuota).toBe(0);
  });

  it("Max tiene cuota diaria de video = 3", () => {
    expect(PLAN_CATALOG.max.dailyVideoQuota).toBe(3);
  });

  it("Ultra tiene cuota diaria de video = 5", () => {
    expect(PLAN_CATALOG.ultra.dailyVideoQuota).toBe(5);
  });

  it("Plus no permite image-to-video", () => {
    expect(PLAN_CATALOG.plus.videoImageToVideo).toBe(false);
  });

  it("Max permite video agent", () => {
    expect(PLAN_CATALOG.max.videoAgent).toBe(true);
  });

  it("Ultra permite todas las resoluciones de video", () => {
    expect(PLAN_CATALOG.ultra.videoResolution).toEqual(["512P", "768P", "1080P"]);
  });

  it("Max solo permite 768P y 1080P", () => {
    expect(PLAN_CATALOG.max.videoResolution).toEqual(["768P", "1080P"]);
  });

  it("Plus no permite ningún video (ni resolutions ni durations)", () => {
    expect(PLAN_CATALOG.plus.videoResolution).toHaveLength(0);
    expect(PLAN_CATALOG.plus.videoDurations).toHaveLength(0);
  });

  it("Todos los planes permiten voice clone y design", () => {
    for (const plan of ["plus", "max", "ultra"] as PlanId[]) {
      expect(PLAN_CATALOG[plan].voiceClone).toBe(true);
      expect(PLAN_CATALOG[plan].voiceDesign).toBe(true);
    }
  });

  it("Todos los planes permiten image-to-image", () => {
    for (const plan of ["plus", "max", "ultra"] as PlanId[]) {
      expect(PLAN_CATALOG[plan].imageToImage).toBe(true);
    }
  });

  it("Todos los planes permiten music cover, lyrics generation y t2a async", () => {
    for (const plan of ["plus", "max", "ultra"] as PlanId[]) {
      expect(PLAN_CATALOG[plan].musicCover).toBe(true);
      expect(PLAN_CATALOG[plan].lyricsGeneration).toBe(true);
      expect(PLAN_CATALOG[plan].t2aAsync).toBe(true);
    }
  });
});

describe("getPlanCapabilities", () => {
  it("devuelve capabilities del plan cuando el id es válido", () => {
    expect(getPlanCapabilities("max").plan).toBe("max");
    expect(getPlanCapabilities("plus").dailyVideoQuota).toBe(0);
    expect(getPlanCapabilities("ultra").dailyVideoQuota).toBe(5);
  });

  it("devuelve 'unknown' cuando el id es null o undefined", () => {
    expect(getPlanCapabilities(null).plan).toBe("unknown");
    expect(getPlanCapabilities(undefined).plan).toBe("unknown");
  });

  it("devuelve 'unknown' cuando el id no es válido", () => {
    expect(getPlanCapabilities("invalid").plan).toBe("unknown");
    expect(getPlanCapabilities("enterprise").plan).toBe("unknown");
    expect(getPlanCapabilities("").plan).toBe("unknown");
  });
});

describe("planAllowsFeature", () => {
  it("Plus no permite video (cuota = 0)", () => {
    expect(planAllowsFeature("plus", "video")).toBe(false);
  });

  it("Max sí permite video", () => {
    expect(planAllowsFeature("max", "video")).toBe(true);
  });

  it("Ultra sí permite video", () => {
    expect(planAllowsFeature("ultra", "video")).toBe(true);
  });

  it("Plus no permite image-to-video pero Max y Ultra sí", () => {
    expect(planAllowsFeature("plus", "videoImageToVideo")).toBe(false);
    expect(planAllowsFeature("max", "videoImageToVideo")).toBe(true);
    expect(planAllowsFeature("ultra", "videoImageToVideo")).toBe(true);
  });

  it("Plan unknown no permite ninguna feature", () => {
    expect(planAllowsFeature("unknown", "imageToImage")).toBe(false);
    expect(planAllowsFeature("unknown", "voiceClone")).toBe(false);
    expect(planAllowsFeature("unknown", "video")).toBe(false);
  });

  it("Todos los planes Plus/Max/Ultra permiten image-to-image y voice clone", () => {
    expect(planAllowsFeature("plus", "imageToImage")).toBe(true);
    expect(planAllowsFeature("max", "imageToImage")).toBe(true);
    expect(planAllowsFeature("ultra", "imageToImage")).toBe(true);
    expect(planAllowsFeature("plus", "voiceClone")).toBe(true);
    expect(planAllowsFeature("max", "voiceClone")).toBe(true);
    expect(planAllowsFeature("ultra", "voiceClone")).toBe(true);
  });
});