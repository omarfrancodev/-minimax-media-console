"use client";

import * as React from "react";
import { FolderOpen } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { FilesBrowser } from "@/components/files/files-browser";
import { ImageLightbox, type LightboxItem } from "@/components/media/image-lightbox";
import { useFiles } from "@/hooks/use-files";
import { useFilesViewStore } from "@/stores/use-files-view-store";
import type { LocalFileRow } from "@/lib/storage/query-files";

function fileToLightboxItem(item: LocalFileRow): LightboxItem | null {
  if (!item.outputPath) return null;
  if (item.modality !== "image") return null;
  return {
    id: item.id,
    src: `/api/minimax/files/content?path=${encodeURIComponent(item.outputPath)}`,
    alt: item.title ?? item.inputSummary ?? item.prompt ?? "imagen",
    downloadName: item.outputPath.split("/").pop() ?? `${item.id}.png`,
    meta: `${item.modality} · ${item.model}`,
  };
}

export default function FilesPage() {
  const view = useFilesViewStore((s) => s.view);
  const modality = useFilesViewStore((s) => s.modality);
  const search = useFilesViewStore((s) => s.search);

  // Debounce search para no saturar SWR
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { items } = useFiles({
    modality: modality === "all" ? undefined : modality,
    search: debouncedSearch || undefined,
    take: 100,
  });

  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [lightboxItems, setLightboxItems] = React.useState<LightboxItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = React.useState(0);

  function handleOpenItem(clicked: LocalFileRow) {
    const lightbox = items
      .filter((i) => i.modality === "image" && !!i.outputPath)
      .map(fileToLightboxItem)
      .filter((x): x is LightboxItem => x !== null);
    if (lightbox.length === 0) return;
    const idx = lightbox.findIndex((l) => l.id === clicked.id);
    setLightboxItems(lightbox);
    setLightboxIndex(idx >= 0 ? idx : 0);
    setLightboxOpen(true);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Archivos locales</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Outputs multimedia guardados en{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">./storage</code>.
        </p>
      </header>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Outputs recientes</CardTitle>
          <CardDescription>
            Vista híbrida: galería o tabla. Click en una imagen abre el visor fullscreen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FilesBrowser externalItems={items} onOpenItem={handleOpenItem} />
        </CardContent>
      </Card>

      <ImageLightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        items={lightboxItems}
        initialIndex={lightboxIndex}
        onIndexChange={setLightboxIndex}
      />
      {/* Suppress unused-var lint for view (lo mantenemos para reactividad del store) */}
      {view ? null : null}
    </div>
  );
}