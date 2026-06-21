import { NextResponse } from "next/server";
import {
  getDefaultCapabilities,
  type CapabilitiesSnapshot,
} from "@/lib/minimax/capabilities";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/capabilities
 *
 * Devuelve la configuración actual de features.
 * Los probes dinámicos se cruzarán en una fase posterior con CapabilityCheck.
 */
export async function GET() {
  const features = getDefaultCapabilities();
  const snapshot: CapabilitiesSnapshot = {
    features,
    probes: [],
  };
  return NextResponse.json({ ok: true, data: snapshot });
}
