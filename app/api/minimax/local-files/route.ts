import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  purpose: z
    .enum(["image", "video", "audio", "music", "upload", "tmp", "general", "voice_clone"])
    .optional(),
  source: z.string().max(50).optional(),
  take: z
    .string()
    .optional()
    .transform((v) => (v ? Number.parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(1).max(500).optional()),
  skip: z
    .string()
    .optional()
    .transform((v) => (v ? Number.parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(0).optional()),
});

/**
 * GET /api/minimax/local-files
 *
 * Lista archivos de la tabla `LocalFile` (tracking de uploads al provider +
 * archivos locales del storage). Permite filtrar por purpose y source.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = querySchema.safeParse({
    purpose: url.searchParams.get("purpose") ?? undefined,
    source: url.searchParams.get("source") ?? undefined,
    take: url.searchParams.get("take") ?? undefined,
    skip: url.searchParams.get("skip") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: parsed.error.message } },
      { status: 400 },
    );
  }

  const where: Record<string, unknown> = {};
  if (parsed.data.purpose) where.purpose = parsed.data.purpose;
  if (parsed.data.source) where.source = parsed.data.source;

  const [items, total] = await Promise.all([
    prisma.localFile.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: parsed.data.take ?? 100,
      skip: parsed.data.skip ?? 0,
    }),
    prisma.localFile.count({ where }),
  ]);

  return NextResponse.json({
    ok: true,
    data: items.map((f) => ({
      id: f.id,
      purpose: f.purpose,
      originalName: f.originalName,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      localPath: f.localPath,
      externalFileId: f.externalFileId,
      source: f.source,
      createdAt: f.createdAt.toISOString(),
    })),
    total,
  });
}