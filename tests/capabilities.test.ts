import { describe, it, expect } from "vitest";
import {
  canExecuteFeature,
  isFeatureVisible,
  type FeatureConfig,
  type CapabilityProbe,
} from "@/lib/minimax/capabilities";

const featureTrue: FeatureConfig = { enabled: "true" };
const featureFalse: FeatureConfig = { enabled: "false" };
const featureProbe: FeatureConfig = { enabled: "probe_required" };

const probeAvailable: CapabilityProbe = {
  feature: "video",
  modality: "video",
  status: "available",
};

const probeUnknown: CapabilityProbe = {
  feature: "video",
  modality: "video",
  status: "unknown",
};

const probeBlocked: CapabilityProbe = {
  feature: "video",
  modality: "video",
  status: "blocked",
};

describe("isFeatureVisible", () => {
  it("oculta features deshabilitadas", () => {
    expect(isFeatureVisible(featureFalse)).toBe(false);
  });
  it("muestra features disponibles", () => {
    expect(isFeatureVisible(featureTrue)).toBe(true);
  });
  it("muestra probe_required aunque probe esté unknown", () => {
    expect(isFeatureVisible(featureProbe, probeUnknown)).toBe(true);
  });
  it("oculta si probe está blocked", () => {
    expect(isFeatureVisible(featureTrue, probeBlocked)).toBe(false);
  });
});

describe("canExecuteFeature", () => {
  it("no permite ejecutar features deshabilitadas", () => {
    expect(canExecuteFeature(featureFalse, probeAvailable)).toBe(false);
  });
  it("permite ejecutar features disponibles con probe available", () => {
    expect(canExecuteFeature(featureProbe, probeAvailable)).toBe(true);
  });
  it("bloquea probe_required sin probe available", () => {
    expect(canExecuteFeature(featureProbe, probeUnknown)).toBe(false);
  });
  it("bloquea si probe está blocked", () => {
    expect(canExecuteFeature(featureTrue, probeBlocked)).toBe(false);
  });
});
