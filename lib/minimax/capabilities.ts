/**
 * Feature flags y capabilities.
 *
 * Reglas (ordenadas por prioridad):
 *   1. Plan: si el plan no permite la feature → feature disabled.
 *   2. Si la feature requiere probe (video actualmente) y el plan la permite
 *      → "probe_required" (se ejecuta solo con probe available).
 *   3. Si todo OK → "true".
 *
 * El plan de subscripción (Plus/Max/Ultra) es la ÚNICA fuente de verdad.
 * No hay override por env. Si en el futuro se quiere un kill switch
 * global, se debe añadir un único flag explícito (no por feature).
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
  /**
   * Razón por la cual la feature está en su estado actual.
   * Útil para mostrar mensajes accionables en UI.
   */
  reason?: "plan_blocked" | "probe_required" | "available";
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

/**
 * Resuelve el modo efectivo de una capability aplicando las reglas:
 *   1. El plan es la única fuente de verdad. Si el plan no permite la
 *      feature → disabled.
 *   2. Si la feature está marcada como `probe_required` en el plan
 *      (actualmente solo `video`) → probe_required.
 *   3. Otherwise → available.
 *
 * IMPORTANTE: ya no se considera ningún override de `ENABLE_*` desde env.
 * El plan es la única fuente de verdad. Si en el futuro se quiere un
 * kill switch global, se debe añadir un único flag explícito (no por
 * feature).
 */
export function resolveFeatureMode(
  featureId: string,
  plan: PlanId,
): { mode: FeatureMode; reason: FeatureConfig["reason"] } {
  // Regla 1: si el plan no permite la feature → disabled.
  if (!planAllowsFeature(plan, featureId)) {
    return { mode: "false", reason: "plan_blocked" };
  }

  // Regla 2: features marcadas como probe_required a nivel plan.
  // Hoy solo "video" cumple esta condición (es costoso y variable).
  if (featureId === "video") {
    return { mode: "probe_required", reason: "probe_required" };
  }

  // Regla 3: disponible.
  return { mode: "true", reason: "available" };
}

/**
 * Devuelve el catálogo de features efectivo para el plan actual.
 *
 * Si no se pasa plan, devuelve la configuración "neutral" asumiendo
 * `plan="max"` (un default razonable para UI; los endpoints server-side
 * siempre pasan el plan real desde UserPlan).
 */
export function getDefaultCapabilities(plan: PlanId = "max"): Record<string, FeatureConfig> {
  const env = getEnv();
  const video = resolveFeatureMode("video", plan);
  const voiceClone = resolveFeatureMode("voiceClone", plan);
  const voiceDesign = resolveFeatureMode("voiceDesign", plan);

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
      models: plan === "plus" ? ["image-01"] : ["image-01", "image-01-live"],
      reason: "available",
    },
    speech: {
      enabled: "true",
      models: ["speech-2.8-turbo", "speech-2.8-hd", "speech-2.6-turbo", "speech-2.6-hd"],
      reason: "available",
    },
    music: {
      enabled: "true",
      models: ["music-2.6", "music-cover", "music-2.6-free", "music-cover-free"],
      reason: "available",
    },
    video: {
      enabled: video.mode,
      models: ["MiniMax-Hailuo-2.3", "MiniMax-Hailuo-2.3-Fast", "MiniMax-Hailuo-02"],
      requiresConfirmation: true,
      reason: video.reason,
    },
    voiceClone: {
      enabled: voiceClone.mode,
      requiresConfirmation: true,
      reason: voiceClone.reason,
    },
    voiceDesign: {
      enabled: voiceDesign.mode,
      requiresConfirmation: true,
      reason: voiceDesign.reason,
    },
  };
}

/** ¿La feature se debe mostrar en UI? */
export function isFeatureVisible(
  feature: FeatureConfig | undefined,
  probe?: CapabilityProbe,
): boolean {
  if (!feature) return false;
  const mode = parseMode(feature.enabled);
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
  const mode = parseMode(feature.enabled);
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

  const mode = parseMode(feature.enabled);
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
