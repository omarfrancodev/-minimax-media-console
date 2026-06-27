import "server-only";
import { prisma } from "@/lib/db";

export type Modality = "image" | "video" | "speech" | "music" | "prompt_refine";

export interface QueryLocalFilesParams {
  modality?: Modality | "all";
  search?: string;
  take?: number;
  skip?: number;
}

export interface LocalFileRow {
  id: string;
  modality: string;
  model: string;
  endpoint: string;
  status: string;
  title: string | null;
  inputSummary: string | null;
  prompt: string | null;
  refinedPrompt: string | null;
  outputPath: string | null;
  outputUrl: string | null;
  outputMimeType: string | null;
  estimatedCostUsd: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface QueryLocalFilesResult {
  items: LocalFileRow[];
  total: number;
}

/**
 * Lista generaciones con output local aplicando filtros opcionales.
 *
 * - `modality`: filtra por modalidad exacta. Si es undefined o "all", no filtra.
 * - `search`: busca (case-insensitive) en `title`, `inputSummary`, `prompt`.
 * - `take`: clamp [1, 200]. Default 50.
 * - `skip`: offset para paginación. Default 0.
 *
 * Solo retorna generaciones con `outputPath != null` (es decir, con archivo local).
 */
export async function queryLocalFiles(
  params: QueryLocalFilesParams = {},
): Promise<QueryLocalFilesResult> {
  const take = Math.min(Math.max(params.take ?? 50, 1), 200);
  const skip = Math.max(params.skip ?? 0, 0);
  const where: Record<string, unknown> = { outputPath: { not: null } };

  if (params.modality && params.modality !== "all") {
    where.modality = params.modality;
  }

  if (params.search && params.search.trim().length > 0) {
    const term = params.search.trim();
    where.OR = [
      { title: { contains: term } },
      { inputSummary: { contains: term } },
      { prompt: { contains: term } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.generation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take,
      skip,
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
        outputUrl: true,
        outputMimeType: true,
        estimatedCostUsd: true,
        errorCode: true,
        errorMessage: true,
        createdAt: true,
      },
    }),
    prisma.generation.count({ where }),
  ]);

  return {
    items: items.map((g) => ({ ...g, createdAt: g.createdAt.toISOString() })),
    total,
  };
}