import "server-only";
import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";

/**
 * Wrapper sobre /v1/files/upload de MiniMax.
 *
 * Acepta un Blob/File/Buffer local y lo sube al provider. Devuelve el `file_id`
 * (entero grande) que después se usa en otros endpoints (voice_clone, image
 * generation i2i, video i2v, etc.).
 */

export interface UploadFileParams {
  file: Blob;
  filename: string;
  purpose?: "voice_clone" | "image_generation" | "video_generation" | "general";
}

export interface UploadFileResult {
  ok: boolean;
  fileId?: number;
  filename?: string;
  bytes?: number;
  createdAt?: number;
  error?: { kind: string; message: string; code: string | number | null };
}

interface UploadFileResponse {
  file?: {
    file_id?: number;
    filename?: string;
    bytes?: number;
    created_at?: number;
    purpose?: string;
  };
  base_resp?: { status_code?: number; status_msg?: string };
}

export async function uploadFileToProvider(
  params: UploadFileParams,
): Promise<UploadFileResult> {
  const purpose = params.purpose ?? "general";
  // FormData multipart
  const fd = new FormData();
  fd.append("purpose", purpose);
  fd.append("file", params.file, params.filename);

  const res = await minimaxRequest<UploadFileResponse>({
    endpoint: MINIMAX_ENDPOINTS.filesUpload,
    method: "POST",
    body: fd,
    contentType: "multipart/form-data",
  });

  if (!res.ok) {
    return {
      ok: false,
      error: res.error
        ? { kind: res.error.kind, message: res.error.message, code: res.error.code }
        : { kind: "unknown", message: "Error desconocido", code: null },
    };
  }

  const data = (res.data ?? {}) as UploadFileResponse;
  const fileId = data.file?.file_id;
  if (!fileId) {
    return {
      ok: false,
      error: { kind: "provider_error", message: "Sin file_id en respuesta", code: null },
    };
  }

  return {
    ok: true,
    fileId,
    filename: data.file?.filename,
    bytes: data.file?.bytes,
    createdAt: data.file?.created_at,
  };
}

/**
 * Sube un blob remoto (URL) al provider.
 * Primero descarga el blob localmente, luego llama a uploadFileToProvider.
 */
export async function uploadRemoteUrlToProvider(
  url: string,
  purpose: UploadFileParams["purpose"] = "general",
  filenameHint?: string,
): Promise<UploadFileResult> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch (e) {
    return {
      ok: false,
      error: {
        kind: "provider_error",
        message: e instanceof Error ? e.message : "fetch failed",
        code: null,
      },
    };
  }
  if (!res.ok) {
    return {
      ok: false,
      error: { kind: "provider_error", message: `HTTP ${res.status}`, code: res.status },
    };
  }
  const blob = await res.blob();
  const filename = filenameHint ?? url.split("/").pop() ?? "upload.bin";
  return uploadFileToProvider({ file: blob, filename, purpose });
}