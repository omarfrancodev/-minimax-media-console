"use client";

import useSWR from "swr";

interface UsageResponse {
  ok: boolean;
  data?: unknown;
  capturedAt?: string;
  error?: { kind: string; message: string };
}

/**
 * Hook SWR para usage/remains.
 * No se suscribe a polling automático: la UI dispara revalidate manual.
 */
export function useUsageRemains() {
  const { data, error, isLoading, mutate } = useSWR<UsageResponse>("/api/minimax/usage/remains", {
    revalidateOnFocus: false,
  });
  return {
    data: data?.data,
    capturedAt: data?.capturedAt,
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
  };
}
