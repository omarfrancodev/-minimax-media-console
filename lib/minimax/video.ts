import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrappers para /v1/video_generation (t2v/i2v/fl2v/s2v) y /v1/video_agent.
 *
 * Endpoints:
 *   - POST /v1/video_generation: text-to-video, image-to-video, first-last-frame, subject-reference
 *   - POST /v1/video_agent: templates predefinidos
 *   - GET  /v1/video_generation/:id: poll status
 *   - POST /v1/files/retrieve_content: descargar video por file_id
 */

export interface VideoCreateParams {
  prompt: string;
  model: string;
  duration: 6 | 10;
  resolution: "512P" | "720P" | "768P" | "1080P";
  sourceKind?: "text" | "first_frame" | "first_last_frame" | "subject_reference";
  firstFrameUrl?: string;
  lastFrameUrl?: string;
  subjectReferenceUrls?: Array<{ type: string; image_file: string }>;
  promptOptimizer?: boolean;
  fastPretreatment?: boolean;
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
  const body: Record<string, unknown> = {
    model: params.model,
    prompt: params.prompt,
    duration: params.duration,
    resolution: params.resolution,
  };
  if (params.promptOptimizer !== undefined) {
    body.prompt_optimizer = params.promptOptimizer;
  }
  if (params.fastPretreatment !== undefined) {
    body.fast_pretreatment = params.fastPretreatment;
  }

  if (params.sourceKind === "first_frame" || params.sourceKind === "first_last_frame") {
    if (!params.firstFrameUrl) {
      return {
        ok: false,
        error: { kind: "validation", message: "first_frame_image es requerido", code: null },
        raw: null,
      };
    }
    body.first_frame_image = params.firstFrameUrl;
    if (params.sourceKind === "first_last_frame" && params.lastFrameUrl) {
      body.last_frame_image = params.lastFrameUrl;
    }
  }
  if (params.sourceKind === "subject_reference" && params.subjectReferenceUrls) {
    body.subject_reference = params.subjectReferenceUrls;
  }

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

  const data = (res.data ?? {}) as VideoCreateResponse;
  const taskId = data.task_id ?? data.external_task_id ?? res.taskId;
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
  file_id?: string | number;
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

  const data = (res.data ?? {}) as VideoTaskResponse;
  return {
    ok: true,
    status: data.status ?? data.state,
    fileId: data.file_id !== undefined ? String(data.file_id) : undefined,
    raw: res.raw,
    error: null,
  };
}

/* -------------------------------------------------------------------------
 * Video Agent (templates)
 * ------------------------------------------------------------------------- */

export interface VideoAgentCreateParams {
  templateId: string;
  /** URLs públicas / data URLs de las imágenes requeridas por el template. */
  mediaInputUrls: string[];
  textInputs?: Record<string, string>;
}

export interface VideoAgentCreateResult {
  ok: boolean;
  taskId?: string;
  raw: unknown;
  error: { kind: string; message: string; code: string | number | null } | null;
}

interface VideoAgentResponse {
  task_id?: string;
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function createVideoAgentTask(
  params: VideoAgentCreateParams,
): Promise<VideoAgentCreateResult> {
  const body: Record<string, unknown> = {
    template_id: params.templateId,
    media_inputs: params.mediaInputUrls.map((url) => ({ type: "image", url })),
  };
  if (params.textInputs) {
    body.text_inputs = Object.entries(params.textInputs).map(([key, value]) => ({
      key,
      value,
    }));
  }

  const res = await minimaxRequest<VideoAgentResponse>({
    endpoint: "/v1/video_agent",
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

  const data = (res.data ?? {}) as VideoAgentResponse;
  return {
    ok: true,
    taskId: data.task_id,
    raw: res.raw,
    error: null,
  };
}

export interface VideoAgentStatusResult {
  ok: boolean;
  status?: string;
  fileId?: string;
  error?: { kind: string; message: string; code: string | number | null };
}

export async function getVideoAgentTaskStatus(taskId: string): Promise<VideoAgentStatusResult> {
  const res = await minimaxRequest<VideoTaskResponse>({
    endpoint: `/v1/video_agent/${taskId}`,
    method: "GET",
  });
  if (!res.ok) {
    return {
      ok: false,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }
  const data = (res.data ?? {}) as VideoTaskResponse;
  return {
    ok: true,
    status: data.status ?? data.state,
    fileId: data.file_id !== undefined ? String(data.file_id) : undefined,
  };
}

/* -------------------------------------------------------------------------
 * Templates
 * ------------------------------------------------------------------------- */

export interface VideoAgentTemplate {
  templateId: string;
  name: string;
  description: string;
  mediaInputs: "required" | "optional";
  textInputs: "required" | "optional";
}

export const VIDEO_AGENT_TEMPLATES: ReadonlyArray<VideoAgentTemplate> = [
  {
    templateId: "392747428568649728",
    name: "Diving",
    description: "Subir una imagen para generar un video del sujeto zambulléndose.",
    mediaInputs: "required",
    textInputs: "optional",
  },
  {
    templateId: "393769180141805569",
    name: "Run for Life",
    description: "Foto de mascota + bestia. Genera video de supervivencia.",
    mediaInputs: "required",
    textInputs: "required",
  },
  {
    templateId: "397087679467597833",
    name: "Transformers",
    description: "Foto de un auto → mecha transformer.",
    mediaInputs: "required",
    textInputs: "optional",
  },
  {
    templateId: "393881433990066176",
    name: "Still rings routine",
    description: "Foto del sujeto → rutina de anillas.",
    mediaInputs: "required",
    textInputs: "optional",
  },
  {
    templateId: "393498001241890824",
    name: "Weightlifting",
    description: "Foto de mascota → levantando pesas.",
    mediaInputs: "required",
    textInputs: "optional",
  },
  {
    templateId: "393488336655310850",
    name: "Climbing",
    description: "Foto del sujeto → escalada deportiva.",
    mediaInputs: "required",
    textInputs: "optional",
  },
];