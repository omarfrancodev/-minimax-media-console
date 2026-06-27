/**
 * Catálogo de planes de subscripción y sus capabilities asociadas.
 *
 * Reglas:
 *   - Este módulo es la única fuente de verdad para qué puede hacer el usuario según su plan.
 *   - El plan activo se persiste en la tabla `UserPlan`.
 *   - `dailyVideoQuota = 0` indica que la feature no está incluida (no se puede ejecutar).
 *   - `dailyVideoQuota > 0` indica cuota diaria limit (Plus=0, Max=3, Ultra=5 según docs).
 */

export type PlanId = "plus" | "max" | "ultra" | "unknown";

export const PLAN_IDS: readonly PlanId[] = ["plus", "max", "ultra", "unknown"] as const;

export interface PlanCapabilities {
  plan: PlanId;
  label: string;
  price: string;
  /** Cuota diaria de generación de video. `0` = no incluido en plan. */
  dailyVideoQuota: number;
  /** Resoluciones de video permitidas para este plan. */
  videoResolution: ("512P" | "768P" | "1080P")[];
  /** Duraciones de video permitidas (en segundos). */
  videoDurations: (6 | 10)[];
  voiceClone: boolean;
  voiceDesign: boolean;
  imageToImage: boolean;
  videoImageToVideo: boolean;
  videoFirstLastFrame: boolean;
  videoSubjectReference: boolean;
  videoAgent: boolean;
  musicCover: boolean;
  lyricsGeneration: boolean;
  t2aAsync: boolean;
  notes: string;
}

export const PLAN_CATALOG: Record<PlanId, PlanCapabilities> = {
  plus: {
    plan: "plus",
    label: "Plus",
    price: "$20 / mes",
    dailyVideoQuota: 0,
    videoResolution: [],
    videoDurations: [],
    voiceClone: true,
    voiceDesign: true,
    imageToImage: true,
    videoImageToVideo: false,
    videoFirstLastFrame: false,
    videoSubjectReference: false,
    videoAgent: false,
    musicCover: true,
    lyricsGeneration: true,
    t2aAsync: true,
    notes: "Video no incluido en este plan.",
  },
  max: {
    plan: "max",
    label: "Max",
    price: "$50 / mes",
    dailyVideoQuota: 3,
    videoResolution: ["768P", "1080P"],
    videoDurations: [6, 10],
    voiceClone: true,
    voiceDesign: true,
    imageToImage: true,
    videoImageToVideo: true,
    videoFirstLastFrame: true,
    videoSubjectReference: true,
    videoAgent: true,
    musicCover: true,
    lyricsGeneration: true,
    t2aAsync: true,
    notes: "Cuota diaria de video: 3 generaciones.",
  },
  ultra: {
    plan: "ultra",
    label: "Ultra",
    price: "$120 / mes",
    dailyVideoQuota: 5,
    videoResolution: ["512P", "768P", "1080P"],
    videoDurations: [6, 10],
    voiceClone: true,
    voiceDesign: true,
    imageToImage: true,
    videoImageToVideo: true,
    videoFirstLastFrame: true,
    videoSubjectReference: true,
    videoAgent: true,
    musicCover: true,
    lyricsGeneration: true,
    t2aAsync: true,
    notes: "Cuota diaria de video: 5 generaciones.",
  },
  unknown: {
    plan: "unknown",
    label: "Sin configurar",
    price: "—",
    dailyVideoQuota: 0,
    videoResolution: [],
    videoDurations: [],
    voiceClone: false,
    voiceDesign: false,
    imageToImage: false,
    videoImageToVideo: false,
    videoFirstLastFrame: false,
    videoSubjectReference: false,
    videoAgent: false,
    musicCover: false,
    lyricsGeneration: false,
    t2aAsync: false,
    notes: "Configura tu plan en Settings para habilitar capacidades.",
  },
};

/**
 * Devuelve las capabilities de un plan por id.
 * Si el id es desconocido (incluido null/undefined/invalid string), devuelve `unknown`.
 */
export function getPlanCapabilities(id: string | null | undefined): PlanCapabilities {
  if (!id) return PLAN_CATALOG.unknown;
  const known = (PLAN_IDS as readonly string[]).includes(id);
  if (!known) return PLAN_CATALOG.unknown;
  return PLAN_CATALOG[id as PlanId];
}

/**
 * ¿El plan permite esta feature?
 * Para video, devuelve false si `dailyVideoQuota === 0` (no incluido).
 */
export function planAllowsFeature(plan: PlanId, feature: string): boolean {
  const caps = PLAN_CATALOG[plan];
  switch (feature) {
    case "imageToImage":
      return caps.imageToImage;
    case "video":
      return caps.dailyVideoQuota > 0;
    case "videoImageToVideo":
      return caps.videoImageToVideo;
    case "videoFirstLastFrame":
      return caps.videoFirstLastFrame;
    case "videoSubjectReference":
      return caps.videoSubjectReference;
    case "videoAgent":
      return caps.videoAgent;
    case "voiceClone":
      return caps.voiceClone;
    case "voiceDesign":
      return caps.voiceDesign;
    case "musicCover":
      return caps.musicCover;
    case "lyricsGeneration":
      return caps.lyricsGeneration;
    case "t2aAsync":
      return caps.t2aAsync;
    default:
      return false;
  }
}