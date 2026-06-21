import { NextResponse } from "next/server";
import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasApiKey()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "auth",
          code: "MISSING_API_KEY",
          message:
            "MINIMAX_API_KEY no está configurada. Añádela a .env.local y reinicia el servidor.",
          retriable: false,
        },
      },
      { status: 503 },
    );
  }

  const res = await minimaxRequest({
    endpoint: MINIMAX_ENDPOINTS.models,
    method: "GET",
  });

  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.error },
      { status: res.status || 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    data: res.data,
  });
}
