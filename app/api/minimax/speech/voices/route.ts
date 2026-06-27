import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SYSTEM_VOICES_SEED, type SystemVoice } from "@/lib/minimax/voices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VOICE_TTL_HOURS = 168; // 7 días

/**
 * GET /api/minimax/speech/voices
 *
 * Devuelve:
 *   - system: voces del sistema (seed hardcoded).
 *   - cloned: voces activas del usuario (no expiradas, no borradas).
 *
 * Marca como expiradas las voces cuyo expiresAt < now antes de devolver.
 */
export async function GET() {
  const now = new Date();

  // Lazy expire
  await prisma.clonedVoice.updateMany({
    where: { status: "active", expiresAt: { lt: now } },
    data: { status: "expired" },
  });

  const cloned = await prisma.clonedVoice.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    ok: true,
    data: {
      system: SYSTEM_VOICES_SEED as ReadonlyArray<SystemVoice>,
      cloned: cloned.map((c) => ({
        id: c.id,
        voiceId: c.voiceId,
        kind: c.kind,
        model: c.model,
        sourceFileId: c.sourceFileId,
        previewFileId: c.previewFileId,
        previewLocalPath: c.previewLocalPath,
        expiresAt: c.expiresAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
        hoursRemaining: Math.max(
          0,
          Math.round((c.expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60)),
        ),
      })),
    },
  });
}