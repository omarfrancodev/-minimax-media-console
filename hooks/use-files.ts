"use client";

import useSWR from "swr";
import type { LocalFileRow } from "@/lib/storage/query-files";

export interface UseFilesFilters {
  modality?: string;
  search?: string;
  take?: number;
  skip?: number;
}

interface FilesApiResponse {
  ok: boolean;
  data?: LocalFileRow[];
  total?: number;
  error?: { kind: string; message: string };
}

function buildKey(filters: UseFilesFilters): string {
  const params = new URLSearchParams();
  if (filters.modality) params.set("modality", filters.modality);
  if (filters.search) params.set("search", filters.search);
  if (filters.take) params.set("take", String(filters.take));
  if (filters.skip) params.set("skip", String(filters.skip));
  const qs = params.toString();
  const base = "/api/minimax/files";
  return qs ? `${base}?${qs}` : base;
}

/**
 * Hook SWR para listar archivos locales con filtros opcionales.
 * Cachea por combinación de filtros y revalida al volver al tab.
 */
export function useFiles(filters: UseFilesFilters = {}) {
  const { data, error, isLoading, mutate } = useSWR<FilesApiResponse>(buildKey(filters));
  return {
    items: data?.data ?? [],
    total: data?.total ?? 0,
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
  };
}