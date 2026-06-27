"use client";

import * as React from "react";
import { FolderOpen } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { FilesBrowser } from "@/components/files/files-browser";
import { FileDetailSheet } from "@/components/files/file-detail-sheet";
import { MediaViewer, inferMediaKind, type MediaViewerItem } from "@/components/media/media-viewer";
import { useFiles } from "@/hooks/use-files";
import { useFilesViewStore } from "@/stores/use-files-view-store";
import type { LocalFileRow } from "@/lib/storage/query-files";

function buildContentUrl(path: string | null): string | null {
  if (!path) return null;
  return `/api/minimax/files/content?path=${encodeURIComponent(path)}`;
}

function fileToViewerItem(item: LocalFileRow): MediaViewerItem | null {
  const url = buildContentUrl(item.outputPath);
  if (!url) return null;
  return {
    id: item.id,
    src: url,
    alt: item.title ?? item.inputSummary ?? item.prompt ?? "archivo",
    kind: inferMediaKind(item.outputMimeType, item.modality),
    downloadName: item.outputPath?.split("/").pop() ?? `${item.id}`,
    meta: `${item.modality} · ${item.model}`,
    mimeType: item.outputMimeType ?? undefined,
  };
}

function fileToAllViewerItems(items: LocalFileRow[]): MediaViewerItem[] {
  return items
    .map(fileToViewerItem)
    .filter((x): x is MediaViewerItem => x !== null);
}

export default function FilesPage() {
  const view = useFilesViewStore((s) => s.view);
  const modality = useFilesViewStore((s) => s.modality);
  const search = useFilesViewStore((s) => s.search);

  // Debounce search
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

  // Visor (image/audio/video fullscreen)
  const [viewerOpen, setViewerOpen] = React.useState(false);
  const [viewerItems, setViewerItems] = React.useState<MediaViewerItem[]>([]);
  const [viewerIndex, setViewerIndex] = React.useState(0);

  // Panel lateral de detalles
  const [detailsItem, setDetailsItem] = React.useState<LocalFileRow | null>(null);
  const [detailsOpen, setDetailsOpen] = React.useState(false);

  function handleOpenItem(clicked: LocalFileRow) {
    const all = fileToAllViewerItems(items);
    if (all.length === 0) return;
    const idx = all.findIndex((l) => l.id === clicked.id);
    setViewerItems(all);
    setViewerIndex(idx >= 0 ? idx : 0);
    setViewerOpen(true);
  }

  function handleOpenDetails(item: LocalFileRow) {
    setDetailsItem(item);
    setDetailsOpen(true);
  }

  function handleDelete(item: LocalFileRow) {
    if (
      !confirm(
        `¿Eliminar "${item.title ?? item.outputPath ?? "archivo"}"?\n\nEsta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    alert(
      "Delete no implementado todavía. La fila de Generation se mantiene aunque el archivo se borre del storage.",
    );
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
          Click en un archivo para abrir el visor integrado; click derecho para más acciones.
        </p>
      </header>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Outputs recientes</CardTitle>
          <CardDescription>
            Vista híbrida (galería/tabla) con visor integrado para image/audio/video y panel
            de detalles con acciones (descargar, copiar URL, abrir).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FilesBrowser
            externalItems={items}
            onOpenItem={handleOpenItem}
            onOpenDetails={handleOpenDetails}
            onDeleteItem={handleDelete}
          />
        </CardContent>
      </Card>

      <MediaViewer
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        items={viewerItems}
        initialIndex={viewerIndex}
        onIndexChange={setViewerIndex}
      />

      <FileDetailSheet
        item={detailsItem}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onOpenInViewer={(it) => {
          setDetailsOpen(false);
          handleOpenItem(it);
        }}
        onDelete={(it) => {
          setDetailsOpen(false);
          handleDelete(it);
        }}
      />
    </div>
  );
}