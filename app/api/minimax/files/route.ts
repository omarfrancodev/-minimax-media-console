import { NextResponse } from "next/server";
import { z } from "zod";
import { queryLocalFiles, type Modality } from "@/lib/storage/query-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const modalitySchema = z
  .enum(["image", "video", "speech", "music", "prompt_refine", "all"])
  .optional();

const querySchema = z.object({
  modality: modalitySchema,
  search: z.string().max(200).optional(),
  take: z
    .string()
    .optional()
    .transform((v) => (v ? Number.parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(1).max(200).optional()),
  skip: z
    .string()
    .optional()
    .transform((v) => (v ? Number.parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(0).optional()),
});

/**
 * GET /api/minimax/files?modality=&search=&take=&skip=
 *
 * Lista generaciones con output local aplicando filtros opcionales.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = querySchema.safeParse({
    modality: url.searchParams.get("modality") ?? undefined,
    search: url.searchParams.get("search") ?? undefined,
    take: url.searchParams.get("take") ?? undefined,
    skip: url.searchParams.get("skip") ?? undefined,
  });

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

  const result = await queryLocalFiles({
    modality: parsed.data.modality as Modality | "all" | undefined,
    search: parsed.data.search,
    take: parsed.data.take,
    skip: parsed.data.skip,
  });

  return NextResponse.json({ ok: true, data: result.items, total: result.total });
}