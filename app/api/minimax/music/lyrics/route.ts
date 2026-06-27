import { NextResponse } from "next/server";
import { z } from "zod";
import { generateLyrics } from "@/lib/minimax/music";
import { hasApiKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  prompt: z.string().min(1).max(2000),
  model: z.string().min(1).default("MiniMax-M3"),
  structure: z.array(z.string()).optional(),
});

/**
 * POST /api/minimax/music/lyrics
 * Genera lyrics a partir de un prompt.
 */
export async function POST(req: Request) {
  if (!hasApiKey()) {
    return NextResponse.json(
      { ok: false, error: { kind: "auth", message: "API key no configurada" } },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "JSON inválido" } },
      { status: 400 },
    );
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "validation",
          message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        },
      },
      { status: 400 },
    );
  }

  const result = await generateLyrics({
    prompt: parsed.data.prompt,
    model: parsed.data.model,
    structure: parsed.data.structure,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error ?? { kind: "provider_error", message: "no lyrics" } },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    data: {
      lyrics: result.lyrics ?? "",
    },
  });
}