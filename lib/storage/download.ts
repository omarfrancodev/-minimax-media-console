import "server-only";
import { writeBinary, type StoragePurpose } from "@/lib/storage/local-files";

/**
 * Descarga un output remoto (URL absoluta del proveedor) y lo guarda
 * en storage local.
 *
 * Importante: NO usamos `minimaxRequest` aquí porque:
 *   1. `buildUrl` antepone `MINIMAX_API_HOST`, lo que rompe URLs absolutas
 *      devueltas por el proveedor (OSS, CDN, etc.).
 *   2. `minimaxRequest` añade `Authorization: Bearer ...`, que esas CDNs
 *      públicas rechazarían.
 * Este fetch es público, sólo para bytes ya emitidos por el proveedor.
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
  let res: Response;
  try {
    res = await fetch(params.url, { cache: "no-store" });
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "fetch failed",
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      error: `Descarga fallida (HTTP ${res.status})`,
    };
  }

  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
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
