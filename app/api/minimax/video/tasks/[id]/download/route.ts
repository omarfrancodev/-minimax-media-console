import { NextResponse } from "next/server";
import { getVideoTaskStatus } from "@/lib/minimax/video";
import { downloadRemoteToStorage } from "@/lib/storage/download";
import { prisma } from "@/lib/db";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Params {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/minimax/video/tasks/:id/download
 * Descarga el video por file_id al storage local.
 */
export async function POST(_req: Request, ctx: Params) {
  if (!hasApiKey()) {
    return NextResponse.json(
      {
        ok: false,
        error: { kind: "auth", code: "MISSING_API_KEY", message: "API key no configurada" },
      },
      { status: 503 },
    );
  }

  const { id } = await ctx.params;
  const status = await getVideoTaskStatus(id);
  if (!status.ok || !status.fileId) {
    return NextResponse.json(
      {
        ok: false,
        error: status.error ?? { kind: "validation", message: "Task sin file_id aún", code: null },
      },
      { status: 400 },
    );
  }

  const url = `https://api.minimax.io/v1/files/retrieve_content?file_id=${encodeURIComponent(status.fileId)}`;
  const downloaded = await downloadRemoteToStorage({
    url,
    purpose: "video",
    extension: "mp4",
    filenameHint: id,
  });

  if (!downloaded.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: { kind: "provider_error", message: downloaded.error ?? "descarga fallida" },
      },
      { status: 502 },
    );
  }

  // Actualizar la generation relacionada
  await prisma.generation.updateMany({
    where: { externalTaskId: id },
    data: {
      outputPath: downloaded.relativePath ?? null,
      outputMimeType: "video/mp4",
    },
  });

  // Registrar el output en LocalFile para que aparezca en /files/manage.
  if (downloaded.relativePath) {
    const { recordLocalOutput } = await import("@/lib/storage/record-output");
    await recordLocalOutput({
      purpose: "video",
      localPath: downloaded.relativePath,
      originalName: downloaded.relativePath.split("/").pop() ?? null,
      mimeType: "video/mp4",
      sizeBytes: downloaded.sizeBytes,
      source: "minimax-output",
      externalFileId: status.fileId,
    });
  }

  return NextResponse.json({
    ok: true,
    taskId: id,
    fileId: status.fileId,
    localPath: downloaded.relativePath,
    sizeBytes: downloaded.sizeBytes,
  });
}
