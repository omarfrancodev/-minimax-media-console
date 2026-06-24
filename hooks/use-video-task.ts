"use client";

import useSWR from "swr";

interface VideoTaskStatus {
  ok: boolean;
  taskId?: string;
  status?: string;
  fileId?: string;
  error?: { kind: string; message: string };
}

export interface UseVideoTaskOptions {
  /** Intervalo de polling en ms. Default 8000. */
  refreshInterval?: number;
  /** Detener el polling al llegar a `success`/`failed`/`completed`. */
  stopOnTerminal?: boolean;
}

const TERMINAL_STATUSES = new Set([
  "completed",
  "success",
  "finished",
  "failed",
  "error",
  "cancelled",
]);

/**
 * Hook SWR que hace polling del estado de una tarea de video.
 * Configurable por opciones. Se detiene solo cuando alcanza un estado
 * terminal si `stopOnTerminal` está activo.
 */
export function useVideoTask(taskId: string | null, options: UseVideoTaskOptions = {}) {
  const { refreshInterval = 8_000, stopOnTerminal = true } = options;

  const swr = useSWR<VideoTaskStatus>(taskId ? `/api/minimax/video/tasks/${taskId}` : null, {
    refreshInterval,
    revalidateOnFocus: false,
  });

  const isTerminal = swr.data?.status ? TERMINAL_STATUSES.has(swr.data.status) : false;
  const effectiveInterval = stopOnTerminal && isTerminal ? 0 : refreshInterval;

  return {
    status: swr.data?.status,
    fileId: swr.data?.fileId,
    error: swr.error?.message ?? swr.data?.error?.message,
    isLoading: swr.isLoading,
    isTerminal,
    effectiveInterval,
  };
}
