import { NextResponse } from "next/server";
import { readLocalFile, storageRoot } from "@/lib/storage/local-files";
import path from "node:path";
import { promises as fs } from "node:fs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/files/content?path=<relative>
 * Devuelve un archivo desde storage local. Sólo rutas relativas.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rel = url.searchParams.get("path");
  if (!rel) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "path requerido" } },
      { status: 400 },
    );
  }

  // No permitir paths absolutos
  if (path.isAbsolute(rel)) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "ruta absoluta no permitida" } },
      { status: 400 },
    );
  }

  const absolute = path.resolve(/* turbopackIgnore: true */ storageRoot(), rel);
  if (!absolute.startsWith(storageRoot() + path.sep)) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "ruta fuera del storage root" } },
      { status: 400 },
    );
  }

  try {
    await fs.access(absolute);
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "not_found", message: "archivo no existe" } },
      { status: 404 },
    );
  }

  const buf = await readLocalFile(absolute);
  const mime = guessMime(rel);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  return new NextResponse(ab, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}

function guessMime(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "pcm":
      return "audio/pcm";
    case "flac":
      return "audio/flac";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "mp4":
      return "video/mp4";
    default:
      return "application/octet-stream";
  }
}
