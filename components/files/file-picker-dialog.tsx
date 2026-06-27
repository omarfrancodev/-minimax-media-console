"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useFiles } from "@/hooks/use-files";
import type { LocalFileRow } from "@/lib/storage/query-files";

export type FilePickerAccept = "image" | "audio" | "video" | "any";

interface FilePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (item: LocalFileRow) => void;
  accept?: FilePickerAccept;
  title?: string;
}

function modalityForAccept(accept: FilePickerAccept): string {
  switch (accept) {
    case "image":
      return "image";
    case "audio":
      return "speech"; // También incluye "music" pero usamos "all" luego
    case "video":
      return "video";
    default:
      return "all";
  }
}

/**
 * Dialog simple para elegir un archivo local desde el historial.
 * Filtra por `accept` y permite seleccionar 1 item.
 */
export function FilePickerDialog({
  open,
  onOpenChange,
  onSelect,
  accept = "any",
  title = "Elegir archivo",
}: Readonly<FilePickerDialogProps>) {
  const modality = modalityForAccept(accept);
  const { items, isLoading } = useFiles({
    modality,
    take: 50,
  });
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement;
      setTimeout(() => closeRef.current?.focus(), 0);
    } else if (triggerRef.current) {
      triggerRef.current.focus();
      triggerRef.current = null;
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div className="flex max-h-[80vh] w-full max-w-3xl flex-col rounded-lg border border-border bg-background shadow-xl">
        <header className="flex items-center justify-between border-b border-border p-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">{title}</h2>
            <Badge variant="muted">{accept}</Badge>
          </div>
          <Button
            ref={closeRef}
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </Button>
        </header>
        <div className="flex-1 overflow-y-auto p-3">
          {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {!isLoading && items.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No hay archivos de tipo {accept} en el historial.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item);
                  onOpenChange(false);
                }}
                className="flex flex-col overflow-hidden rounded-md border border-border bg-card text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="aspect-video bg-muted">
                  {item.modality === "image" && item.outputPath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/minimax/files/content?path=${encodeURIComponent(item.outputPath)}`}
                      alt={item.title ?? "preview"}
                      className="h-full w-full object-cover"
                    />
                  ) : item.modality === "video" && item.outputPath ? (
                    <video
                      src={`/api/minimax/files/content?path=${encodeURIComponent(item.outputPath)}`}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  ) : item.outputPath ? (
                    <audio
                      controls
                      preload="none"
                      className="h-full w-full"
                      src={`/api/minimax/files/content?path=${encodeURIComponent(item.outputPath)}`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                      Sin preview
                    </div>
                  )}
                </div>
                <div className="p-2 text-xs">
                  <p className="line-clamp-2 font-medium">
                    {item.title ?? item.inputSummary ?? item.prompt ?? "—"}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground">{item.model}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}