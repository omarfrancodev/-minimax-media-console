// One-shot script: crea registros en LocalFile para los outputs que ya
// existen en ./storage/ pero nunca se registraron.
//
// Uso:  node scripts/backfill-local-files.mjs
//
// Idempotente. Después de correrlo, los outputs aparecen en /files/manage.

import { PrismaClient } from "@prisma/client";
import { promises as fs } from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

// Mapeo consistente con PURPOSE_DIR de local-files.ts (los subdirs usan `s`).
const PURPOSE_DIRS = [
  { purpose: "image", dirName: "images" },
  { purpose: "video", dirName: "videos" },
  { purpose: "audio", dirName: "audio" },
  { purpose: "music", dirName: "music" },
  { purpose: "upload", dirName: "uploads" },
  { purpose: "tmp", dirName: "tmp" },
];

function inferMimeType(filename) {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (!ext) return null;
  const map = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    pcm: "audio/pcm",
    flac: "audio/flac",
    m4a: "audio/mp4",
    mp4: "video/mp4",
  };
  return map[ext] ?? null;
}

async function scanPurpose(root, purpose, dirName) {
  const dir = path.join(root, dirName);
  let entries = [];
  try {
    entries = await fs.readdir(dir);
  } catch {
    return { scanned: 0, created: 0, skipped: 0 };
  }
  let scanned = 0;
  let created = 0;
  let skipped = 0;
  for (const name of entries) {
    if (name.startsWith(".")) continue; // excluir dotfiles (.gitkeep, etc.)
    const absolute = path.join(dir, name);
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    const stat = await fs.stat(absolute).catch(() => null);
    if (!stat?.isFile()) continue;
    scanned += 1;
    const existing = await prisma.localFile.findFirst({
      where: { localPath: relative, purpose },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    try {
      await prisma.localFile.create({
        data: {
          purpose,
          localPath: relative,
          originalName: name,
          mimeType: inferMimeType(name),
          sizeBytes: stat.size,
          source: "backfill",
        },
      });
      created += 1;
      console.log(`  + ${purpose}/${name} (${stat.size} bytes)`);
    } catch (e) {
      console.error(`  ! ${relative}: ${String(e)}`);
    }
  }
  return { scanned, created, skipped };
}

async function main() {
  const root = path.resolve("./storage");
  console.log(`[backfill] Scanning ${root}`);

  let scanned = 0;
  let created = 0;
  let skipped = 0;
  for (const { purpose, dirName } of PURPOSE_DIRS) {
    const r = await scanPurpose(root, purpose, dirName);
    scanned += r.scanned;
    created += r.created;
    skipped += r.skipped;
  }

  console.log("\n[backfill] Done.");
  console.log(`  scanned: ${scanned}`);
  console.log(`  created: ${created}`);
  console.log(`  skipped: ${skipped}`);
}

try {
  await main();
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}
