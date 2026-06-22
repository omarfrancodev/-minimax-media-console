import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const takeParam = Number.parseInt(url.searchParams.get("take") ?? "50", 10);
  const take = Number.isFinite(takeParam) ? Math.min(Math.max(takeParam, 1), 200) : 50;

  const items = await prisma.generation.findMany({
    where: { outputPath: { not: null } },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      modality: true,
      model: true,
      endpoint: true,
      status: true,
      title: true,
      inputSummary: true,
      prompt: true,
      refinedPrompt: true,
      outputPath: true,
      outputMimeType: true,
      outputUrl: true,
      createdAt: true,
      estimatedCostUsd: true,
      errorCode: true,
      errorMessage: true,
    },
  });
  return NextResponse.json({ ok: true, data: items });
}
