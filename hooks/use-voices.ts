"use client";

import useSWR from "swr";
import type { SystemVoice } from "@/lib/minimax/voices";

export interface ClonedVoiceRow {
  id: string;
  voiceId: string;
  kind: string;
  model: string;
  sourceFileId: number | null;
  previewFileId: number | null;
  previewLocalPath: string | null;
  expiresAt: string;
  createdAt: string;
  hoursRemaining: number;
}

interface VoicesResponse {
  ok: boolean;
  data?: {
    system: ReadonlyArray<SystemVoice>;
    cloned: ClonedVoiceRow[];
  };
  error?: { kind: string; message: string };
}

/**
 * Hook SWR que devuelve system voices + voces clonadas activas.
 * Refrescar tras crear/borrar voces (usar `mutate`).
 */
export function useVoices() {
  const { data, error, isLoading, mutate } = useSWR<VoicesResponse>(
    "/api/minimax/speech/voices",
  );
  return {
    system: data?.data?.system ?? [],
    cloned: data?.data?.cloned ?? [],
    error: error?.message ?? data?.error?.message,
    isLoading,
    refresh: mutate,
  };
}