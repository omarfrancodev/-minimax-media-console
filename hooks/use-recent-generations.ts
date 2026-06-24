"use client";

import useSWR from "swr";

export interface GenerationRow {
  id: string;
  modality: string;
  model: string;
  endpoint: string;
  status: string;
  title: string | null;
  inputSummary: string | null;
  prompt: string | null;
  refinedPrompt: string | null;
  outputPath: string | null;
  outputMimeType: string | null;
  estimatedCostUsd: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

interface FilesApiResponse {
  ok: boolean;
  data?: GenerationRow[];
  error?: { kind: string; message: string };
}

/**
 * Hook SWR para listar generaciones con output local.
 * Reutiliza el endpoint /api/minimax/files (que ya devuelve generaciones
 * con outputPath != null). Suficiente para el dashboard.
 */
export function useRecentGenerations(limit = 8) {
  const { data, error, isLoading, mutate } = useSWR<FilesApiResponse>(
    `/api/minimax/files?take=${limit}`,
  );
  return {
    items: data?.data ?? [],
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
  };
}
