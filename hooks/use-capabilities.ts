"use client";

import useSWR from "swr";

export interface CapabilitiesSnapshot {
  features: Record<string, { enabled: string }>;
  probes: Array<{ feature: string; status: string; model?: string; checkedAt?: string }>;
}

interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: { kind: string; message: string };
}

/**
 * Hook SWR para el snapshot de capabilities.
 * Cachea por sesión y revalida al volver al tab.
 */
export function useCapabilities() {
  const { data, error, isLoading, mutate } = useSWR<ApiResponse<CapabilitiesSnapshot>>(
    "/api/minimax/capabilities",
  );
  return {
    data: data?.data,
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
  };
}
