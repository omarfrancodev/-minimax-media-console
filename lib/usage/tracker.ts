/**
 * Tracker de uso.
 *
 * Capa de persistencia para UsageSnapshot, Generation, CapabilityCheck.
 * El endpoint HTTP llama a estas funciones para mantener historial.
 */

import { prisma } from "@/lib/db";
import type { MiniMaxError } from "@/lib/minimax/errors";
import { estimateCostUsd, type EstimateParams } from "@/lib/usage/estimator";

export type GenerationStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface CreateGenerationInput {
  modality: string;
  model: string;
  endpoint: string;
  status?: GenerationStatus;
  title?: string;
  inputSummary?: string;
  prompt?: string;
  refinedPrompt?: string;
  params?: Record<string, unknown>;
  requestHash?: string;
  rawRequest?: unknown;
}

export async function createGeneration(input: CreateGenerationInput) {
  return prisma.generation.create({
    data: {
      modality: input.modality,
      model: input.model,
      endpoint: input.endpoint,
      status: input.status ?? "running",
      title: input.title ?? null,
      inputSummary: input.inputSummary ?? null,
      prompt: input.prompt ?? null,
      refinedPrompt: input.refinedPrompt ?? null,
      paramsJson: input.params ? JSON.stringify(input.params) : null,
      requestHash: input.requestHash ?? null,
      rawRequestJson: input.rawRequest ? safeStringify(input.rawRequest) : null,
    },
  });
}

export interface UpdateGenerationInput {
  id: string;
  status: GenerationStatus;
  externalTaskId?: string;
  externalFileId?: string;
  outputPath?: string;
  outputUrl?: string;
  outputMimeType?: string;
  refinedPrompt?: string;
  usage?: Record<string, unknown>;
  error?: MiniMaxError;
  rawResponse?: unknown;
  estimateCostParams?: EstimateParams;
  estimateCostUnits?: number;
  estimateCostCharacters?: number;
  estimateExtra?: Record<string, string | number>;
}

export async function updateGeneration(input: UpdateGenerationInput) {
  const estimated =
    input.status === "completed" && input.estimateCostParams
      ? estimateCostUsd({
          ...input.estimateCostParams,
          units: input.estimateCostUnits,
          characters: input.estimateCostCharacters,
          extra: input.estimateExtra,
        })
      : undefined;

  return prisma.generation.update({
    where: { id: input.id },
    data: {
      status: input.status,
      externalTaskId: input.externalTaskId ?? undefined,
      externalFileId: input.externalFileId ?? undefined,
      outputPath: input.outputPath ?? undefined,
      outputUrl: input.outputUrl ?? undefined,
      outputMimeType: input.outputMimeType ?? undefined,
      refinedPrompt: input.refinedPrompt ?? undefined,
      usageJson: input.usage ? JSON.stringify(input.usage) : undefined,
      estimatedCostUsd: estimated ?? undefined,
      errorCode: input.error ? String(input.error.code ?? "") : undefined,
      errorMessage: input.error ? input.error.message : undefined,
      rawResponseJson: input.rawResponse ? safeStringify(input.rawResponse) : undefined,
      completedAt: input.status === "completed" || input.status === "failed" ? new Date() : undefined,
    },
  });
}

export async function recordUsageSnapshot(source: string, raw: unknown) {
  return prisma.usageSnapshot.create({
    data: {
      source,
      rawResponseJson: safeStringify(raw),
    },
  });
}

export async function recordCapabilityCheck(input: {
  feature: string;
  modality: string;
  model?: string;
  endpoint: string;
  status: string;
  error?: MiniMaxError;
  rawResponse?: unknown;
}) {
  return prisma.capabilityCheck.create({
    data: {
      feature: input.feature,
      modality: input.modality,
      model: input.model ?? null,
      endpoint: input.endpoint,
      status: input.status,
      errorCode: input.error ? String(input.error.code ?? "") : null,
      errorMessage: input.error ? input.error.message : null,
      rawResponseJson: input.rawResponse ? safeStringify(input.rawResponse) : null,
    },
  });
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return JSON.stringify({ error: "unserializable" });
  }
}
