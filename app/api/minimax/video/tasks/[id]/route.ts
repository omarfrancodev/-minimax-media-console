import { NextResponse } from "next/server";
import { getVideoTaskStatus } from "@/lib/minimax/video";
import { prisma } from "@/lib/db";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, ctx: Params) {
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
  const result = await getVideoTaskStatus(id);

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
  }

  // Actualizar Generation con externalFileId cuando esté disponible
  if (result.fileId) {
    await prisma.generation.updateMany({
      where: { externalTaskId: id },
      data: { externalFileId: result.fileId },
    });
  }

  // Si terminó, marcar completed/failed en DB
  if (
    result.status === "completed" ||
    result.status === "success" ||
    result.status === "finished"
  ) {
    await prisma.generation.updateMany({
      where: { externalTaskId: id, status: "running" },
      data: { status: "completed", completedAt: new Date() },
    });
  } else if (result.status === "failed" || result.status === "error") {
    await prisma.generation.updateMany({
      where: { externalTaskId: id, status: "running" },
      data: { status: "failed", completedAt: new Date() },
    });
  }

  return NextResponse.json({
    ok: true,
    taskId: id,
    status: result.status,
    fileId: result.fileId,
  });
}
