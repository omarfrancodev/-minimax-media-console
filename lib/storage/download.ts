import { minimaxRequest } from "@/lib/minimax/client";
import { writeBinary, type StoragePurpose } from "@/lib/storage/local-files";

/**
 * Descarga un output remoto y lo guarda en storage local.
 */

export interface DownloadRemoteParams {
  url: string;
  purpose: StoragePurpose;
  extension: string;
  filenameHint?: string;
}

export interface DownloadRemoteResult {
  ok: boolean;
  absolutePath?: string;
  relativePath?: string;
  sizeBytes?: number;
  error?: string;
}

export async function downloadRemoteToStorage(
  params: DownloadRemoteParams,
): Promise<DownloadRemoteResult> {
  const res = await minimaxRequest({
    endpoint: params.url,
    method: "GET",
    expectBinary: true,
  });

  if (!res.ok || !res.raw) {
    return {
      ok: false,
      error: res.error?.message ?? "Descarga fallida",
    };
  }

  const buf = res.raw as Buffer;
  const written = await writeBinary({
    purpose: params.purpose,
    data: buf,
    extension: params.extension,
    filenameHint: params.filenameHint,
  });

  return {
    ok: true,
    absolutePath: written.absolutePath,
    relativePath: written.relativePath,
    sizeBytes: written.sizeBytes,
  };
}
