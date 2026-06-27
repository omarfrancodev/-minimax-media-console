import { NextResponse } from "next/server";
import path from "node:path";
import { prisma } from "@/lib/db";
import { deleteLocalFile, storageRoot } from "@/lib/storage/local-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DELETE /api/minimax/local-files/[id]
 *
 * Elimina un LocalFile de la DB y (si `localPath` es local) borra el archivo
 * físico del storage. No llama al provider (eso requiere endpoint específico
 * de MiniMax y está fuera de scope por ahora).
 */
export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const file = await prisma.localFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json(
      { ok: false, error: { kind: "not_found", message: "LocalFile no encontrado" } },
      { status: 404 },
    );
  }

  // Intentar borrar del filesystem si la ruta es local (no remote:// ni http).
  if (
    file.localPath &&
    !file.localPath.startsWith("remote://") &&
    !file.localPath.startsWith("http")
  ) {
    try {
      const root = storageRoot();
      const absolute = path.resolve(root, file.localPath);
      // Re-chequeo defensivo contra path traversal.
      if (absolute.startsWith(root + path.sep)) {
        await deleteLocalFile(absolute);
      }
    } catch (e) {
      // Logueamos pero no fallamos el DELETE de DB.
      console.warn(`[local-files/delete] no se pudo borrar archivo: ${e}`);
    }
  }

  await prisma.localFile.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

/**
 * PATCH /api/minimax/local-files/[id] (placeholder; expandir si hace falta).
 */
export async function PATCH() {
  return NextResponse.json(
    { ok: false, error: { kind: "not_implemented", message: "PATCH no implementado" } },
    { status: 501 },
  );
}