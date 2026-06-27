import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/db";
import { storageRoot } from "@/lib/storage/local-files";

/**
 * Backfill: escanea `./storage/<purpose>/` y crea registros en `LocalFile`
 * para los archivos que existen en disco pero no tienen registro.
 *
 * Idempotente: si el registro ya existe (misma `localPath` + `purpose`), no
 * duplica. Se usa en:
 *   - Endpoint admin `POST /api/minimax/local-files/backfill`
 *   - Script CLI `node scripts/backfill-local-files.mjs`
 */
export interface BackfillResult {
  scanned: number;
  created: number;
  skipped: number;
  errors: Array<{ file: string; error: string }>;
}

// Mapeo consistente con PURPOSE_DIR de local-files.ts. Usamos los nombres de
// subdirectorio (con `s` en "images", "videos") para que el scanner no
// tenga que reimplementar el mapping.
const PURPOSE_DIRS: Array<{ purpose: string; dirName: string }> = [
  { purpose: "image", dirName: "images" },
  { purpose: "video", dirName: "videos" },
  { purpose: "audio", dirName: "audio" },
  { purpose: "music", dirName: "music" },
  { purpose: "upload", dirName: "uploads" },
  { purpose: "tmp", dirName: "tmp" },
];

function inferMimeType(filename: string): string | null {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (!ext) return null;
  const map: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    pcm: "audio/pcm",
    flac: "audio/flac",
    m4a: "audio/mp4",
    mp4: "video/mp4",
  };
  return map[ext] ?? null;
}

export async function backfillLocalFiles(): Promise<BackfillResult> {
  const root = storageRoot();
  const result: BackfillResult = { scanned: 0, created: 0, skipped: 0, errors: [] };

  for (const { purpose, dirName } of PURPOSE_DIRS) {
    const dir = path.join(root, dirName);
    let entries: string[] = [];
    try {
      entries = await fs.readdir(dir);
    } catch {
      continue;
    }

    for (const name of entries) {
      const absolute = path.join(dir, name);
      const relative = path.relative(root, absolute).split(path.sep).join("/");
      const stat = await fs.stat(absolute).catch(() => null);
      if (!stat?.isFile()) {
        continue;
      }

      result.scanned += 1;

      const existing = await prisma.localFile.findFirst({
        where: { localPath: relative, purpose },
        select: { id: true },
      });
      if (existing) {
        result.skipped += 1;
        continue;
      }

      try {
        await prisma.localFile.create({
          data: {
            purpose,
            localPath: relative,
            originalName: name,
            mimeType: inferMimeType(name),
            sizeBytes: stat.size,
            source: "backfill",
          },
        });
        result.created += 1;
      } catch (e) {
        result.errors.push({
          file: relative,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
  }

  return result;
}