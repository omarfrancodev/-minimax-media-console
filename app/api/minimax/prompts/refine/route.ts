import { NextResponse } from "next/server";
import { promptRefineRequestSchema, promptRefineResponseSchema } from "@/lib/minimax/schemas";
import { refinePrompt } from "@/lib/prompts/refiner";
import { createGeneration, updateGeneration } from "@/lib/usage/tracker";
import { hasApiKey } from "@/lib/env";
import { buildErrorFromPartial } from "@/lib/minimax/error-normalize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "JSON inválido" } },
      { status: 400 },
    );
  }

  const parsed = promptRefineRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "validation",
          message: parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        },
      },
      { status: 400 },
    );
  }

  if (!hasApiKey()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          kind: "auth",
          code: "MISSING_API_KEY",
          message: "MINIMAX_API_KEY no configurada",
          retriable: false,
        },
      },
      { status: 503 },
    );
  }

  const generation = await createGeneration({
    modality: "prompt_refine",
    model: parsed.data.model,
    endpoint: "/v1/chat/completions",
    status: "running",
    title: `Refine → ${parsed.data.modality}`,
    inputSummary: parsed.data.rawPrompt.slice(0, 200),
    prompt: parsed.data.rawPrompt,
    params: { style: parsed.data.style, language: parsed.data.language },
  });

  const result = await refinePrompt({
    modality: parsed.data.modality,
    rawPrompt: parsed.data.rawPrompt,
    model: parsed.data.model,
    style: parsed.data.style,
    language: parsed.data.language,
  });

  if (!result.ok) {
    const err = buildErrorFromPartial({
      kind: result.error?.kind,
      code: result.error?.code,
      message: result.error?.message ?? "Error desconocido",
      httpStatus: 500,
      retriable: false,
    });
    await updateGeneration({
      id: generation.id,
      status: "failed",
      error: err,
    });
    return NextResponse.json(
      { ok: false, error: result.error, generationId: generation.id },
      { status: 502 },
    );
  }

  // Validar estructura de la respuesta
  const validated = promptRefineResponseSchema.safeParse(result.data);
  if (!validated.success) {
    await updateGeneration({
      id: generation.id,
      status: "failed",
      error: {
        kind: "validation",
        code: null,
        message: "Estructura inesperada: " + validated.error.issues[0]?.message,
        httpStatus: 500,
        retriable: false,
      },
      rawResponse: result.data,
    });
    return NextResponse.json(
      {
        ok: false,
        error: { kind: "validation", message: "Estructura inesperada del refiner" },
        data: result.data,
        generationId: generation.id,
      },
      { status: 502 },
    );
  }

  await updateGeneration({
    id: generation.id,
    status: "completed",
    refinedPrompt: validated.data.optimized_prompt,
    usage: result.usage ?? undefined,
    rawResponse: result.data,
  });

  return NextResponse.json({
    ok: true,
    data: validated.data,
    model: parsed.data.model,
    usage: result.usage,
    generationId: generation.id,
  });
}
