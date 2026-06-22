import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getEnv } from "@/lib/env";

/**
 * Helpers de filesystem local para outputs multimedia.
 * Reglas:
 *   - Las rutas se resuelven siempre dentro de LOCAL_STORAGE_ROOT.
 *   - Ningún path construido a partir de input del usuario sale del root.
 *   - Este módulo es server-only y solo se ejecuta en Route Handlers
 *     (`runtime = "nodejs"`).
 *
 * Nota sobre Turbopack:
 *   Turbopack emite un warning NFT durante `next build` porque este
 *   módulo combina `path.resolve` con `process.cwd()`. Es informativo,
 *   no impide el build, y la app funciona en runtime. La causa y las
 *   mitigaciones intentadas están documentadas en `next.config.ts`.
 */

export type StoragePurpose = "image" | "video" | "audio" | "music" | "upload" | "tmp";

const PURPOSE_DIR: Record<StoragePurpose, string> = {
  image: "images",
  video: "videos",
  audio: "audio",
  music: "music",
  upload: "uploads",
  tmp: "tmp",
};

export function storageRoot(): string {
  return path.resolve(process.cwd(), getEnv().LOCAL_STORAGE_ROOT);
}

export function purposeDir(purpose: StoragePurpose): string {
  return path.join(storageRoot(), PURPOSE_DIR[purpose]);
}

export async function ensurePurposeDir(purpose: StoragePurpose): Promise<string> {
  const dir = purposeDir(purpose);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

function sanitizeName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^_+/, "")
    .slice(0, 120);
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export interface WriteBinaryParams {
  purpose: StoragePurpose;
  data: Buffer | Uint8Array;
  extension: string;
  filenameHint?: string;
}

export interface WriteBinaryResult {
  absolutePath: string;
  relativePath: string;
  sizeBytes: number;
}

export async function writeBinary(params: WriteBinaryParams): Promise<WriteBinaryResult> {
  const dir = await ensurePurposeDir(params.purpose);
  const ext = params.extension.replace(/^\.+/, "").toLowerCase();
  const id = generateId();
  const safeHint = params.filenameHint ? sanitizeName(params.filenameHint) : null;
  const baseName = safeHint
    ? `${id}__${safeHint.replace(/\.[^.]+$/, "")}.${ext}`
    : `${id}.${ext}`;
  const absolutePath = path.join(dir, baseName);
  await fs.writeFile(absolutePath, params.data);
  const stat = await fs.stat(absolutePath);
  return {
    absolutePath,
    relativePath: path.relative(storageRoot(), absolutePath),
    sizeBytes: stat.size,
  };
}

export async function deleteLocalFile(absolutePath: string): Promise<void> {
  const root = storageRoot();
  const target = path.resolve(absolutePath);
  if (!target.startsWith(root + path.sep) && target !== root) {
    throw new Error("Ruta fuera del storage root");
  }
  await fs.unlink(target).catch(() => undefined);
}

export async function readLocalFile(absolutePath: string): Promise<Buffer> {
  const root = storageRoot();
  const target = path.resolve(absolutePath);
  if (!target.startsWith(root + path.sep) && target !== root) {
    throw new Error("Ruta fuera del storage root");
  }
  return fs.readFile(target);
}