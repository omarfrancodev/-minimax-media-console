import { NextResponse } from "next/server";
import { uploadFileToProvider } from "@/lib/minimax/files";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/minimax/files/upload
 *
 * Recibe multipart/form-data con campos:
 *   - file: el binario
 *   - purpose (opcional): "voice_clone" | "image_generation" | "video_generation" | "general"
 *
 * Sube el archivo al provider (/v1/files/upload) y persiste un registro
 * en `LocalFile` con el file_id retornado.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "multipart/form-data requerido" } },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", message: "campo 'file' requerido" } },
      { status: 400 },
    );
  }

  const purposeRaw = form.get("purpose");
  const purpose =
    typeof purposeRaw === "string" &&
    ["voice_clone", "image_generation", "video_generation", "general"].includes(purposeRaw)
      ? (purposeRaw as "voice_clone" | "image_generation" | "video_generation" | "general")
      : "general";

  const uploaded = await uploadFileToProvider({
    file,
    filename: file.name || "upload.bin",
    purpose,
  });

  if (!uploaded.ok || uploaded.fileId === undefined) {
    return NextResponse.json(
      { ok: false, error: uploaded.error ?? { kind: "provider_error", message: "upload failed" } },
      { status: 502 },
    );
  }

  // Persistir en LocalFile para tracking local (sin descargar el binario).
  try {
    await prisma.localFile.create({
      data: {
        purpose,
        originalName: uploaded.filename ?? file.name,
        mimeType: file.type || null,
        sizeBytes: uploaded.bytes ?? null,
        localPath: `remote://minimax/${uploaded.fileId}`,
        externalFileId: String(uploaded.fileId),
        source: "minimax-upload",
      },
    });
  } catch (e) {
    // No bloqueamos si falla la persistencia local; el upload ya fue exitoso.
    console.warn("[files/upload] local persistence failed:", e);
  }

  return NextResponse.json({
    ok: true,
    data: {
      fileId: uploaded.fileId,
      filename: uploaded.filename,
      bytes: uploaded.bytes,
      purpose,
    },
  });
}