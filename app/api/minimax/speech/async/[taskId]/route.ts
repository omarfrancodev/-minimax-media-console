import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSpeechAsyncTaskStatus } from "@/lib/minimax/speech";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/speech/async/[taskId]
 * Polling del estado de la tarea async.
 */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ taskId: string }> },
) {
  const { taskId } = await ctx.params;
  const result = await getSpeechAsyncTaskStatus(taskId);

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
  }

  // Si la tarea terminó y tiene file_id, persistir en Generation
  if (result.status === "Success" && result.fileId !== undefined) {
    await prisma.generation.updateMany({
      where: { asyncTaskId: taskId },
      data: {
        externalFileId: String(result.fileId),
        status: "completed",
        completedAt: new Date(),
      },
    });
  } else if (result.status === "Failed") {
    await prisma.generation.updateMany({
      where: { asyncTaskId: taskId },
      data: { status: "failed" },
    });
  }

  return NextResponse.json({
    ok: true,
    data: {
      taskId,
      status: result.status,
      fileId: result.fileId,
    },
  });
}