import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    MINIMAX_API_KEY: "test-key",
    MINIMAX_API_HOST: "https://api.minimax.io",
    MINIMAX_TOKEN_PLAN_REMAINS_URL: "https://www.minimax.io/v1/token_plan/remains",
    MINIMAX_KEY_TYPE: "subscription" as const,
    DATABASE_URL: "file:./dev.db",
    LOCAL_STORAGE_ROOT: "./storage",
    DEFAULT_TEXT_MODEL: "MiniMax-M3",
    DEFAULT_PROMPT_REFINER_MODEL: "MiniMax-M3",
  }),
  hasApiKey: () => true,
  maskApiKey: () => "sk-…-xyz",
}));

import {
  canExecuteFeatureWithContext,
  type FeatureConfig,
  type CapabilityProbe,
} from "@/lib/minimax/capabilities";

const featureTrue: FeatureConfig = { enabled: "true" };
const featureProbe: FeatureConfig = { enabled: "probe_required" };

const probeAvailable: CapabilityProbe = {
  feature: "video",
  modality: "video",
  status: "available",
};

describe("canExecuteFeatureWithContext (plan + quota)", () => {
  it("devuelve ok si no hay plan configurado y feature habilitada", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "imageToImage", undefined, {});
    expect(r).toEqual({ ok: true, reason: "ok" });
  });

  it("Plan unknown bloquea features que requieren plan", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "imageToImage", undefined, {
      plan: "unknown",
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("plan_blocked");
  });

  it("Plan Plus bloquea video (cuota=0)", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "video", probeAvailable, {
      plan: "plus",
      videoRemaining: 0,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("plan_blocked");
  });

  it("Plan Max con cuota agotada devuelve quota_exhausted", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "video", probeAvailable, {
      plan: "max",
      videoRemaining: 0,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("quota_exhausted");
  });

  it("Plan Max con cuota disponible devuelve ok", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "video", probeAvailable, {
      plan: "max",
      videoRemaining: 2,
    });
    expect(r).toEqual({ ok: true, reason: "ok" });
  });

  it("Plan Plus con voice clone permitido (Plus incluye voice)", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "voiceClone", undefined, {
      plan: "plus",
    });
    expect(r).toEqual({ ok: true, reason: "ok" });
  });

  it("Plan Plus bloquea video agent", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "videoAgent", undefined, {
      plan: "plus",
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("plan_blocked");
  });

  it("Plan Ultra permite video agent", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "videoAgent", undefined, {
      plan: "ultra",
    });
    expect(r).toEqual({ ok: true, reason: "ok" });
  });

  it("Probe bloqueado tiene prioridad sobre plan", () => {
    const blocked: CapabilityProbe = { ...probeAvailable, status: "blocked" };
    const r = canExecuteFeatureWithContext(featureTrue, "video", blocked, {
      plan: "ultra",
      videoRemaining: 5,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("blocked");
  });

  it("probe_required sin probe available devuelve probe_missing", () => {
    const r = canExecuteFeatureWithContext(featureProbe, "video", undefined, {
      plan: "max",
      videoRemaining: 3,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("probe_missing");
  });

  it("Plan unknown sin videoRemaining chequeado no bloquea por quota", () => {
    const r = canExecuteFeatureWithContext(featureTrue, "voiceClone", undefined, {
      plan: "unknown",
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("plan_blocked");
  });
});

import { resolveFeatureMode, getDefaultCapabilities } from "@/lib/minimax/capabilities";

describe("resolveFeatureMode (plan only)", () => {
  it("plan que no permite la feature → disabled con reason=plan_blocked", () => {
    const r = resolveFeatureMode("videoImageToVideo", "plus");
    expect(r).toEqual({ mode: "false", reason: "plan_blocked" });
  });

  it("plan Plus permite voiceClone → true", () => {
    const r = resolveFeatureMode("voiceClone", "plus");
    expect(r).toEqual({ mode: "true", reason: "available" });
  });

  it("video en plan que lo soporta → probe_required", () => {
    expect(resolveFeatureMode("video", "max")).toEqual({
      mode: "probe_required",
      reason: "probe_required",
    });
    expect(resolveFeatureMode("video", "ultra")).toEqual({
      mode: "probe_required",
      reason: "probe_required",
    });
  });

  it("video en plan Plus (no soporta) → plan_blocked", () => {
    expect(resolveFeatureMode("video", "plus")).toEqual({
      mode: "false",
      reason: "plan_blocked",
    });
  });

  it("no hay override por env: el plan siempre gana", () => {
    // Mismo resultado independientemente de lo que diga cualquier env.
    expect(resolveFeatureMode("voiceClone", "plus")).toEqual({
      mode: "true",
      reason: "available",
    });
    expect(resolveFeatureMode("videoAgent", "plus")).toEqual({
      mode: "false",
      reason: "plan_blocked",
    });
    expect(resolveFeatureMode("videoAgent", "ultra")).toEqual({
      mode: "true",
      reason: "available",
    });
  });
});

describe("getDefaultCapabilities(plan)", () => {
  it("plan=plus: video disabled, voiceClone enabled, voiceDesign enabled", () => {
    const caps = getDefaultCapabilities("plus");
    expect(caps.video.enabled).toBe("false");
    expect(caps.video.reason).toBe("plan_blocked");
    expect(caps.voiceClone.enabled).toBe("true");
    expect(caps.voiceDesign.enabled).toBe("true");
    expect(caps.image.enabled).toBe("true");
  });

  it("plan=max: video probe_required, voiceClone enabled", () => {
    const caps = getDefaultCapabilities("max");
    expect(caps.video.enabled).toBe("probe_required");
    expect(caps.video.reason).toBe("probe_required");
    expect(caps.voiceClone.enabled).toBe("true");
  });

  it("plan=ultra: video probe_required", () => {
    const caps = getDefaultCapabilities("ultra");
    expect(caps.video.enabled).toBe("probe_required");
  });

  it("plan=unknown: todo disabled", () => {
    const caps = getDefaultCapabilities("unknown");
    expect(caps.video.enabled).toBe("false");
    expect(caps.voiceClone.enabled).toBe("false");
    expect(caps.voiceDesign.enabled).toBe("false");
    expect(caps.image.enabled).toBe("true"); // image sigue habilitado incluso sin plan
  });
});