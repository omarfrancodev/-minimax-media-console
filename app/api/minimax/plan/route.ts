import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  getPlanCapabilities,
  PLAN_IDS,
  type PlanId,
} from "@/lib/minimax/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/minimax/plan
 *
 * Devuelve el plan activo (último registro de UserPlan) o `unknown` si no hay
 * ninguno. La UI lo usa para colorear capabilities y mostrar quota usage.
 */
export async function GET() {
  const record = await prisma.userPlan.findFirst({
    orderBy: { detectedAt: "desc" },
  });

  if (!record) {
    return NextResponse.json({
      ok: true,
      data: {
        plan: getPlanCapabilities("unknown"),
        source: null,
        detectedAt: null,
      },
    });
  }

  const planId = (PLAN_IDS as readonly string[]).includes(record.plan)
    ? (record.plan as PlanId)
    : "unknown";

  return NextResponse.json({
    ok: true,
    data: {
      plan: getPlanCapabilities(planId),
      source: record.source,
      detectedAt: record.detectedAt.toISOString(),
    },
  });
}

const putBodySchema = z.object({
  plan: z.enum(["plus", "max", "ultra"]),
  notes: z.string().max(500).optional(),
});

/**
 * PUT /api/minimax/plan
 *
 * Registra un plan manual. No sobrescribe registros anteriores: crea uno nuevo
 * para mantener historial.
 */
export async function PUT(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "JSON inválido" } },
      { status: 400 },
    );
  }

  const parsed = putBodySchema.safeParse(body);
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

  const record = await prisma.userPlan.create({
    data: {
      plan: parsed.data.plan,
      source: "manual",
      notes: parsed.data.notes ?? null,
    },
  });

  return NextResponse.json({
    ok: true,
    data: {
      plan: getPlanCapabilities(record.plan as PlanId),
      source: record.source,
      detectedAt: record.detectedAt.toISOString(),
    },
  });
}