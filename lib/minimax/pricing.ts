/**
 * Pricing reference local.
 * No sustituye billing real. Es editable.
 */

export interface PricingEntry {
  unit: string;
  usd: number;
}

export const PRICING_REFERENCE: Record<string, Record<string, PricingEntry>> = {
  image: {
    "image-01": { unit: "image", usd: 0.0035 },
  },
  speech: {
    "speech-2.8-turbo": { unit: "million_characters", usd: 60 },
    "speech-2.8-hd": { unit: "million_characters", usd: 100 },
  },
  music: {
    "music-2.6": { unit: "song_up_to_5_min", usd: 0.15 },
  },
  video: {
    "MiniMax-Hailuo-2.3-Fast:768P:6": { unit: "video", usd: 0.19 },
    "MiniMax-Hailuo-2.3-Fast:768P:10": { unit: "video", usd: 0.32 },
    "MiniMax-Hailuo-2.3-Fast:1080P:6": { unit: "video", usd: 0.33 },
    "MiniMax-Hailuo-2.3:768P:6": { unit: "video", usd: 0.28 },
    "MiniMax-Hailuo-2.3:768P:10": { unit: "video", usd: 0.56 },
    "MiniMax-Hailuo-2.3:1080P:6": { unit: "video", usd: 0.49 },
  },
};

export function lookupPricing(
  modality: string,
  model: string,
  extra?: Record<string, string | number>,
): PricingEntry | null {
  const mod = PRICING_REFERENCE[modality];
  if (!mod) return null;
  if (modality === "video" && extra) {
    const key = `${model}:${extra.resolution ?? "768P"}:${extra.duration ?? 6}`;
    return mod[key] ?? mod[model] ?? null;
  }
  return mod[model] ?? null;
}
