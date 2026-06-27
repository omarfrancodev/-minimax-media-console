"use client";

import useSWR from "swr";

export interface LocalFileRowAdmin {
  id: string;
  purpose: string;
  originalName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  localPath: string;
  externalFileId: string | null;
  source: string;
  createdAt: string;
}

interface LocalFilesResponse {
  ok: boolean;
  data?: LocalFileRowAdmin[];
  total?: number;
  error?: { kind: string; message: string };
}

interface UseLocalFilesFilters {
  purpose?: string;
  source?: string;
  take?: number;
  skip?: number;
}

function buildKey(filters: UseLocalFilesFilters): string {
  const params = new URLSearchParams();
  if (filters.purpose) params.set("purpose", filters.purpose);
  if (filters.source) params.set("source", filters.source);
  if (filters.take) params.set("take", String(filters.take));
  if (filters.skip) params.set("skip", String(filters.skip));
  const qs = params.toString();
  const base = "/api/minimax/local-files";
  return qs ? `${base}?${qs}` : base;
}

/**
 * Hook SWR para listar LocalFile (tracking de uploads al provider + storage).
 */
export function useLocalFiles(filters: UseLocalFilesFilters = {}) {
  const { data, error, isLoading, mutate } = useSWR<LocalFilesResponse>(buildKey(filters));
  return {
    items: data?.data ?? [],
    total: data?.total ?? 0,
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
  };
}