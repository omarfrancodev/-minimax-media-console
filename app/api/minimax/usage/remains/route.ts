import { NextResponse } from "next/server";
import { getEnv, hasApiKey } from "@/lib/env";
import { recordUsageSnapshot } from "@/lib/usage/tracker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/usage/remains
 *
 * Llama al endpoint de Token Plan para consultar uso/remain.
 * Persiste un UsageSnapshot.
 */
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

  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(env.MINIMAX_TOKEN_PLAN_REMAINS_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${env.MINIMAX_API_KEY}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch failed";
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "provider_error",
          code: null,
          message: msg,
          retriable: true,
        },
      },
      { status: 502 },
    );
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "provider_error",
          code: null,
          message: `Error HTTP ${res.status} al consultar usage/remains.`,
          retriable: res.status >= 500,
        },
      },
      { status: res.status || 502 },
    );
  }

  await recordUsageSnapshot("token_plan_remains", parsed);

  return NextResponse.json({
    ok: true,
    data: parsed,
    capturedAt: new Date().toISOString(),
  });
}
