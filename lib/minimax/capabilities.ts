/**
 * Feature flags y capabilities.
 *
 * Reglas:
 *   - Las funciones no triviales pasan por un flag.
 *   - El estado se compone de: flag manual + último probe + errores reales.
 *   - isFeatureVisible: ¿se muestra en UI?
 *   - canExecuteFeature: ¿se puede ejecutar?
 */

import { getEnv } from "@/lib/env";

export type FeatureStatus =
  | "unknown"
  | "available"
  | "blocked"
  | "rate_limited"
  | "failed"
  | "disabled";

export type FeatureMode = "true" | "false" | "probe_required";

export interface FeatureConfig {
  enabled: FeatureMode;
  models?: string[];
  requiresConfirmation?: boolean;
}

export interface CapabilityProbe {
  feature: string;
  modality: string;
  model?: string;
  status: FeatureStatus;
  errorCode?: string | number | null;
  errorMessage?: string;
  checkedAt?: string;
}

export interface CapabilitiesSnapshot {
  features: Record<string, FeatureConfig>;
  probes: CapabilityProbe[];
}

function parseMode(value: string | boolean | undefined): FeatureMode {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === "true" || value === "1") return "true";
  if (value === "false" || value === "0" || value === "" || value === undefined) return "false";
  if (value === "probe_required") return "probe_required";
  return "false";
}

function modeString(mode: string | boolean | undefined): "true" | "false" | "probe_required" {
  return parseMode(mode);
}

export function getDefaultCapabilities(): Record<string, FeatureConfig> {
  const env = getEnv();
  return {
    text: {
      enabled: "true",
      models: ["MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
    },
    promptRefiner: {
      enabled: "true",
      defaultModel: env.DEFAULT_PROMPT_REFINER_MODEL,
    } as FeatureConfig,
    image: {
      enabled: "true",
      models: ["image-01"],
    },
    speech: {
      enabled: "true",
      models: ["speech-2.8-turbo", "speech-2.8-hd"],
    },
    music: {
      enabled: "true",
      models: ["music-2.6"],
    },
    video: {
      enabled: parseMode(env.ENABLE_VIDEO),
      models: [
        "MiniMax-Hailuo-2.3",
        "MiniMax-Hailuo-2.3-Fast",
        "MiniMax-Hailuo-02",
      ],
      requiresConfirmation: true,
    },
    voiceClone: {
      enabled: parseMode(env.ENABLE_VOICE_CLONE),
      requiresConfirmation: true,
    },
    voiceDesign: {
      enabled: parseMode(env.ENABLE_VOICE_DESIGN),
      requiresConfirmation: true,
    },
  };
}

/** ¿La feature se debe mostrar en UI? */
export function isFeatureVisible(
  feature: FeatureConfig | undefined,
  probe?: CapabilityProbe,
): boolean {
  if (!feature) return false;
  const mode = modeString(feature.enabled);
  if (mode === "false") return false;
  if (probe?.status === "blocked") return false;
  if (mode === "probe_required") {
    return probe?.status === "available" || probe?.status === "unknown";
  }
  return true;
}

/** ¿La feature se puede ejecutar? */
export function canExecuteFeature(
  feature: FeatureConfig | undefined,
  probe?: CapabilityProbe,
): boolean {
  if (!feature) return false;
  const mode = modeString(feature.enabled);
  if (mode === "false") return false;
  if (mode === "probe_required" && probe?.status !== "available") {
    return false;
  }
  if (probe?.status === "blocked") return false;
  if (probe?.status === "disabled") return false;
  return true;
}
