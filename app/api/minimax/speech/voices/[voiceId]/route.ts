import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DELETE /api/minimax/speech/voices/[voiceId]
 *
 * Marca la voz como deleted. En esta versión NO llama al provider DELETE
 * (la documentación no expone un endpoint público para borrar voz clonada
 * del lado del provider; expira automáticamente a los 168h).
 */
export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ voiceId: string }> },
) {
  const { voiceId } = await ctx.params;
  const record = await prisma.clonedVoice.findUnique({ where: { voiceId } });
  if (!record) {
    return NextResponse.json(
      { ok: false, error: { kind: "not_found", message: "voice_id no encontrado" } },
      { status: 404 },
    );
  }
  await prisma.clonedVoice.update({
    where: { voiceId },
    data: { status: "deleted" },
  });
  return NextResponse.json({ ok: true });
}