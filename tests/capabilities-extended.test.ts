import { describe, it, expect } from "vitest";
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