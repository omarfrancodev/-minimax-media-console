"use client";

import useSWR from "swr";
import {
  canExecuteFeatureWithContext,
  type FeatureConfig,
} from "@/lib/minimax/capabilities";
import type { PlanCapabilities, PlanId } from "@/lib/minimax/plans";
import type { VideoQuotaUsage } from "@/lib/usage/quota-server";

export interface CapabilityProbeRow {
  feature: string;
  status: string;
  model?: string;
  checkedAt?: string;
}

export interface CapabilitiesSnapshot {
  plan: PlanCapabilities;
  planSource: string | null;
  planDetectedAt: string | null;
  features: Record<string, FeatureConfig>;
  probes: CapabilityProbeRow[];
  quotas: {
    video: VideoQuotaUsage;
  };
}

interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: { kind: string; message: string };
}

type FeatureStatus =
  | "unknown"
  | "available"
  | "blocked"
  | "rate_limited"
  | "failed"
  | "disabled";

/**
 * Hook SWR para el snapshot de capabilities (incluye plan + quota).
 * Cachea por sesión y revalida al volver al tab.
 */
export function useCapabilities() {
  const { data, error, isLoading, mutate } = useSWR<ApiResponse<CapabilitiesSnapshot>>(
    "/api/minimax/capabilities",
  );

  const snapshot = data?.data;
  const plan: PlanId = snapshot?.plan.plan ?? "unknown";

  /**
   * Helper que evalúa si una feature puede ejecutarse considerando plan + quota + probe.
   * Usa `canExecuteFeatureWithContext` del lado del cliente (no requiere server-only).
   */
  function canExecute(featureId: string): boolean {
    if (!snapshot) return false;
    const feature = snapshot.features[featureId];
    const probe = snapshot.probes.find((p) => p.feature === featureId);
    const result = canExecuteFeatureWithContext(
      feature,
      featureId,
      probe
        ? {
            feature: probe.feature,
            modality: "",
            status: probe.status as FeatureStatus,
            model: probe.model,
            checkedAt: probe.checkedAt,
          }
        : undefined,
      {
        plan,
        videoRemaining: snapshot.quotas?.video?.remaining,
      },
    );
    return result.ok;
  }

  return {
    data: snapshot,
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
    canExecute,
    isVideoQuotaExhausted:
      !!snapshot?.quotas?.video &&
      snapshot.quotas.video.dailyQuota > 0 &&
      snapshot.quotas.video.remaining <= 0,
  };
}