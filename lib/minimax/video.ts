import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrapper para /v1/video_generation.
 * Crea tasks, consulta estado y descarga por file_id.
 */

export interface VideoCreateParams {
  prompt: string;
  model: string;
  duration: 6 | 10;
  resolution: "768P" | "1080P";
}

export interface VideoCreateResult {
  ok: boolean;
  taskId?: string;
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
}

interface VideoCreateResponse {
  task_id?: string;
  external_task_id?: string;
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function createVideoTask(params: VideoCreateParams): Promise<VideoCreateResult> {
  const body = {
    model: params.model,
    prompt: params.prompt,
    duration: params.duration,
    resolution: params.resolution,
  };

  const res = await minimaxRequest<VideoCreateResponse>({
    endpoint: MINIMAX_ENDPOINTS.videoGeneration,
    method: "POST",
    body,
  });

  if (!res.ok) {
    return {
      ok: false,
      raw: res.raw,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  const taskId = res.data?.task_id ?? res.data?.external_task_id ?? res.taskId;
  if (!taskId) {
    return {
      ok: false,
      raw: res.raw,
      error: { kind: "provider_error", message: "Sin task_id en la respuesta", code: null },
    };
  }
  return { ok: true, taskId, raw: res.raw, error: null };
}

export interface VideoTaskStatusResult {
  ok: boolean;
  status?: string;
  fileId?: string;
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
}

interface VideoTaskResponse {
  status?: string;
  state?: string;
  file_id?: string;
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function getVideoTaskStatus(taskId: string): Promise<VideoTaskStatusResult> {
  const res = await minimaxRequest<VideoTaskResponse>({
    endpoint: MINIMAX_ENDPOINTS.videoTask(taskId),
    method: "GET",
  });

  if (!res.ok) {
    return {
      ok: false,
      raw: res.raw,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  return {
    ok: true,
    status: res.data?.status ?? res.data?.state,
    fileId: res.data?.file_id,
    raw: res.raw,
    error: null,
  };
}
