/**
 * Schemas Zod compartidos para requests/responses de los endpoints internos.
 */

import { z } from "zod";

export const promptRefineRequestSchema = z.object({
  modality: z.enum(["image", "video", "speech", "music"]),
  rawPrompt: z.string().min(1).max(4000),
  style: z.string().max(200).optional(),
  model: z.string().min(1),
  language: z.string().max(10).optional(),
  outputFormat: z.literal("structured-json").default("structured-json"),
});

export const promptRefineResponseSchema = z.object({
  optimized_prompt: z.string().min(1),
  negative_prompt: z.string().nullable().optional(),
  rationale: z.string().optional(),
  parameters: z
    .object({
      style: z.string().nullable().optional(),
      lighting: z.string().nullable().optional(),
      composition: z.string().nullable().optional(),
      camera: z.string().nullable().optional(),
      mood: z.string().nullable().optional(),
    })
    .partial()
    .optional(),
  warnings: z.array(z.string()).optional(),
});

export const imageGenerateRequestSchema = z.object({
  prompt: z.string().min(1).max(8000),
  model: z.string().min(1).default("image-01"),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "3:2", "2:3"]).optional(),
  n: z.number().int().min(1).max(4).default(1),
  responseFormat: z.enum(["url", "b64_json"]).default("url"),
  usePromptOptimizer: z.boolean().default(true),
  refinedPrompt: z.string().optional(),
  width: z.number().int().min(512).max(2048).optional(),
  height: z.number().int().min(512).max(2048).optional(),
  seed: z.number().int().optional(),
  subjectReferences: z
    .array(
      z.object({
        type: z.literal("character"),
        imageFile: z.string().min(1),
      }),
    )
    .max(3)
    .optional(),
});

export const speechGenerateRequestSchema = z.object({
  text: z.string().min(1).max(10000),
  model: z.enum(["speech-2.8-turbo", "speech-2.8-hd"]).default("speech-2.8-turbo"),
  voiceId: z.string().min(1),
  format: z.enum(["mp3", "wav", "pcm", "flac"]).default("mp3"),
  speed: z.number().min(0.5).max(2).default(1),
  volume: z.number().min(0).max(10).default(1),
  pitch: z.number().min(-12).max(12).default(0),
});

export const musicGenerateRequestSchema = z.object({
  prompt: z.string().min(1).max(2000),
  lyrics: z.string().max(3500).optional(),
  model: z
    .enum(["music-2.6", "music-cover", "music-2.6-free", "music-cover-free"])
    .default("music-2.6"),
  refinedPrompt: z.string().optional(),
  referenceAudioFileId: z.number().int().optional(),
  referenceAudioUrl: z.string().url().optional(),
  isInstrumental: z.boolean().default(false),
  lyricsOptimizer: z.boolean().default(false),
  audioSetting: z
    .object({
      sampleRate: z.union([z.literal(16000), z.literal(24000), z.literal(32000), z.literal(44100)]).optional(),
      bitrate: z.union([z.literal(32000), z.literal(64000), z.literal(128000), z.literal(256000)]).optional(),
      format: z.enum(["mp3", "wav", "pcm"]).optional(),
    })
    .optional(),
});

export const lyricsGenerateRequestSchema = z.object({
  prompt: z.string().min(1).max(2000),
  model: z.string().min(1).default("MiniMax-M3"),
  structure: z.array(z.string()).optional(),
});

export const videoProbeRequestSchema = z.object({
  model: z.string().min(1),
  duration: z.union([z.literal(6), z.literal(10)]).default(6),
  resolution: z.enum(["768P", "1080P"]).default("768P"),
  confirmConsumption: z.literal(true),
});

export const videoCreateRequestSchema = z
  .object({
    prompt: z.string().min(1).max(4000),
    model: z.string().min(1),
    duration: z.union([z.literal(6), z.literal(10)]).default(6),
    resolution: z
      .enum(["512P", "720P", "768P", "1080P"])
      .default("768P"),
    confirmConsumption: z.literal(true),
    refinedPrompt: z.string().optional(),
    sourceKind: z
      .enum(["text", "first_frame", "first_last_frame", "subject_reference"])
      .default("text"),
    firstFrameFileId: z.number().int().optional(),
    lastFrameFileId: z.number().int().optional(),
    subjectReferences: z
      .array(
        z.object({
          type: z.string(),
          imageFileId: z.number().int(),
        }),
      )
      .max(4)
      .optional(),
    promptOptimizer: z.boolean().default(true),
    fastPretreatment: z.boolean().default(false),
  })
  .refine(
    (data) => {
      if (data.sourceKind === "first_frame" || data.sourceKind === "first_last_frame") {
        return data.firstFrameFileId !== undefined;
      }
      return true;
    },
    {
      message: "firstFrameFileId requerido cuando sourceKind es first_frame o first_last_frame",
      path: ["firstFrameFileId"],
    },
  )
  .refine(
    (data) => {
      if (data.sourceKind === "first_last_frame") {
        return data.lastFrameFileId !== undefined;
      }
      return true;
    },
    {
      message: "lastFrameFileId requerido cuando sourceKind es first_last_frame",
      path: ["lastFrameFileId"],
    },
  );

export const videoAgentCreateRequestSchema = z.object({
  templateId: z.string().min(1),
  mediaFileIds: z.array(z.number().int()).min(1),
  textInputs: z.record(z.string()).optional(),
  confirmConsumption: z.literal(true),
});
