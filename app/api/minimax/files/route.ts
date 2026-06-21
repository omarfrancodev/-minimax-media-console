import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const items = await prisma.generation.findMany({
    where: { outputPath: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      modality: true,
      model: true,
      outputPath: true,
      outputMimeType: true,
      outputUrl: true,
      createdAt: true,
      estimatedCostUsd: true,
    },
  });
  return NextResponse.json({ ok: true, data: items });
}
