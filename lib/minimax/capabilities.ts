/**
 * Feature flags y capabilities.
 *
 * Reglas:
 *   - Las funciones no triviales pasan por un flag.
 *   - El estado se compone de: flag manual + último probe + errores reales.
 *   - isFeatureVisible: ¿se muestra en UI?
 *   - canExecuteFeature: ¿se puede ejecutar? (legacy, solo flag + probe)
 *   - canExecuteFeatureWithContext: extendido, considera plan + quota.
 */

import { getEnv } from "@/lib/env";
import {
  PLAN_CATALOG,
  type PlanId,
  planAllowsFeature,
} from "@/lib/minimax/plans";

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
      models: ["MiniMax-Hailuo-2.3", "MiniMax-Hailuo-2.3-Fast", "MiniMax-Hailuo-02"],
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

/** ¿La feature se puede ejecutar? (legacy: solo flag + probe) */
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

/* -------------------------------------------------------------------------
 * Extended capability checking (plan + quota aware)
 * ------------------------------------------------------------------------- */

export type CanExecuteReason =
  | "ok"
  | "disabled"
  | "probe_missing"
  | "blocked"
  | "plan_blocked"
  | "quota_exhausted";

export interface CanExecuteResult {
  ok: boolean;
  reason: CanExecuteReason;
}

export interface ExecuteContext {
  plan?: PlanId;
  videoRemaining?: number;
}

/**
 * Versión extendida que considera plan de subscripción y quota diaria.
 *
 * - Si el plan no permite la feature → `plan_blocked`.
 * - Si la feature es video y la cuota diaria está agotada → `quota_exhausted`.
 * - Si el plan es `unknown` y la feature requiere plan específico → `plan_blocked`.
 */
export function canExecuteFeatureWithContext(
  feature: FeatureConfig | undefined,
  featureId: string,
  probe: CapabilityProbe | undefined,
  ctx: ExecuteContext = {},
): CanExecuteResult {
  if (!feature) {
    return { ok: false, reason: "disabled" };
  }

  const mode = modeString(feature.enabled);
  if (mode === "false") {
    return { ok: false, reason: "disabled" };
  }

  if (probe?.status === "blocked") {
    return { ok: false, reason: "blocked" };
  }
  if (probe?.status === "disabled") {
    return { ok: false, reason: "disabled" };
  }

  if (mode === "probe_required" && probe?.status !== "available") {
    return { ok: false, reason: "probe_missing" };
  }

  // Plan check (only if plan is provided)
  if (ctx.plan) {
    const allowed = planAllowsFeature(ctx.plan, featureId);
    if (!allowed) {
      return { ok: false, reason: "plan_blocked" };
    }
  }

  // Quota check for video
  if (featureId === "video" && ctx.videoRemaining !== undefined) {
    if (ctx.videoRemaining <= 0 && PLAN_CATALOG[ctx.plan ?? "unknown"].dailyVideoQuota > 0) {
      return { ok: false, reason: "quota_exhausted" };
    }
  }

  return { ok: true, reason: "ok" };
}

/**
 * Snapshot de capabilities combinando flags + probes + plan + quota.
 */
export interface EffectiveCapabilities extends CapabilitiesSnapshot {
  plan: import("@/lib/minimax/plans").PlanCapabilities;
  planSource: string | null;
  planDetectedAt: string | null;
  quotas: {
    video: import("@/lib/usage/quota-server").VideoQuotaUsage;
  };
}

/**
 * Construye un snapshot efectivo. La carga de plan/quota se hace en el caller
 * (porque el caller tiene acceso al runtime: Prisma + server-only).
 */
export function mergeCapabilities(
  features: Record<string, FeatureConfig>,
  probes: CapabilityProbe[],
  plan: import("@/lib/minimax/plans").PlanCapabilities,
  planSource: string | null,
  planDetectedAt: string | null,
  videoQuota: import("@/lib/usage/quota-server").VideoQuotaUsage,
): EffectiveCapabilities {
  return {
    features,
    probes,
    plan,
    planSource,
    planDetectedAt,
    quotas: { video: videoQuota },
  };
}
