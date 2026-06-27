import "server-only";
import { prisma } from "@/lib/db";

/**
 * Registra un output local en la tabla `LocalFile` para que aparezca en
 * `/files/manage` y `/files/uploads`. Es idempotente: si ya existe un
 * registro con la misma `localPath` y `purpose`, no inserta duplicado.
 *
 * Se llama desde los endpoints que descargan o escriben un output en
 * `./storage` (image, speech, music, video, voice design).
 */
export type OutputPurpose = "image" | "video" | "audio" | "music" | "upload" | "tmp";

export interface RecordLocalOutputParams {
  purpose: OutputPurpose;
  localPath: string;
  originalName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  source?: string;
  externalFileId?: string | null;
}

export async function recordLocalOutput(
  params: RecordLocalOutputParams,
): Promise<void> {
  if (!params.localPath) return;

  // Idempotencia: si ya hay un registro con misma localPath y purpose, no duplicar.
  const existing = await prisma.localFile.findFirst({
    where: {
      localPath: params.localPath,
      purpose: params.purpose,
    },
    select: { id: true },
  });
  if (existing) return;

  await prisma.localFile.create({
    data: {
      purpose: params.purpose,
      localPath: params.localPath,
      originalName: params.originalName ?? null,
      mimeType: params.mimeType ?? null,
      sizeBytes: params.sizeBytes ?? null,
      source: params.source ?? "minimax-output",
      externalFileId: params.externalFileId ?? null,
    },
  });
}