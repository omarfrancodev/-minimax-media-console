import { NextResponse } from "next/server";
import { backfillLocalFiles } from "@/lib/storage/backfill";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/local-files/backfill
 *
 * Escanea ./storage/ y crea registros en LocalFile para los archivos que
 * existen en disco pero no tienen registro (ej. outputs anteriores a esta
 * sesión).
 *
 * Solo permitido si la API key está configurada (cualquier auth future aplica
 * aquí también).
 */
export async function POST() {
  if (!hasApiKey()) {
    return NextResponse.json(
      { ok: false, error: { kind: "auth", message: "API key no configurada" } },
      { status: 503 },
    );
  }

  const result = await backfillLocalFiles();
  return NextResponse.json({ ok: true, data: result });
}