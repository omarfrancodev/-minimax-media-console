import { NextResponse } from "next/server";
import { VIDEO_AGENT_TEMPLATES } from "@/lib/minimax/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/video/templates
 *
 * Lista de Video Agent templates disponibles (hardcoded del OpenAPI overview).
 * En el futuro podría refrescarse contra un endpoint dinámico del provider.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    data: VIDEO_AGENT_TEMPLATES,
  });
}