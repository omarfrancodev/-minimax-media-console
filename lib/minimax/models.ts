/**
 * Catálogo local de modelos conocidos de MiniMax.
 * Complementa, no sustituye, la respuesta de /v1/models.
 */

export const MINIMAX_MODELS = {
  text: ["MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
  image: ["image-01"],
  speech: ["speech-2.8-turbo", "speech-2.8-hd"],
  music: ["music-2.6"],
  video: [
    "MiniMax-Hailuo-2.3",
    "MiniMax-Hailuo-2.3-Fast",
    "MiniMax-Hailuo-02",
  ],
} as const;

export type Modality = keyof typeof MINIMAX_MODELS;

export const VIDEO_RESOLUTIONS = ["768P", "1080P"] as const;
export type VideoResolution = (typeof VIDEO_RESOLUTIONS)[number];

export const VIDEO_DURATIONS = [6, 10] as const;
export type VideoDuration = (typeof VIDEO_DURATIONS)[number];

export const IMAGE_ASPECT_RATIOS = [
  "1:1",
  "16:9",
  "9:16",
  "4:3",
  "3:4",
  "21:9",
] as const;
export type ImageAspectRatio = (typeof IMAGE_ASPECT_RATIOS)[number];
