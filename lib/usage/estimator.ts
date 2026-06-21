import { lookupPricing } from "@/lib/minimax/pricing";

/**
 * Estimador de costos locales.
 * Importante: NO sustituye billing real de MiniMax.
 */

export interface EstimateParams {
  modality: string;
  model: string;
  units?: number;
  characters?: number;
  extra?: Record<string, string | number>;
}

export function estimateCostUsd(params: EstimateParams): number | null {
  const entry = lookupPricing(params.modality, params.model, params.extra);
  if (!entry) return null;
  switch (entry.unit) {
    case "image":
      return entry.usd * (params.units ?? 1);
    case "video":
      return entry.usd;
    case "song_up_to_5_min":
      return entry.usd;
    case "million_characters": {
      const chars = params.characters ?? 0;
      return entry.usd * (chars / 1_000_000);
    }
    default:
      return entry.usd * (params.units ?? 1);
  }
}
