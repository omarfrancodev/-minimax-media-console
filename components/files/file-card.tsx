"use client";

import * as React from "react";
import {
  FileImage,
  FileVideo,
  FileAudio,
  FileText,
  Download,
  Info,
  Maximize2,
  Check,
  Copy,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface FileCardProps {
  item: LocalFileRow;
  onOpen?: (item: LocalFileRow) => void;
  onOpenDetails?: (item: LocalFileRow) => void;
  onDelete?: (item: LocalFileRow) => void;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  className?: string;
}

function getModalityIcon(modality: string) {
  switch (modality) {
    case "image":
      return FileImage;
    case "video":
      return FileVideo;
    case "speech":
    case "music":
      return FileAudio;
    default:
      return FileText;
  }
}

function buildContentUrl(outputPath: string | null): string | null {
  if (!outputPath) return null;
  return `/api/minimax/files/content?path=${encodeURIComponent(outputPath)}`;
}

// Componentes wrapper declarados a nivel de módulo (no se crean en render).
// Cada uno resuelve a un componente Lucide estático.
function ImageModalityIcon({ className }: { className?: string }) {
  return <FileImage className={className} />;
}
function VideoModalityIcon({ className }: { className?: string }) {
  return <FileVideo className={className} />;
}
function AudioModalityIcon({ className }: { className?: string }) {
  return <FileAudio className={className} />;
}
function TextModalityIcon({ className }: { className?: string }) {
  return <FileText className={className} />;
}

const MODALITY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  image: ImageModalityIcon,
  video: VideoModalityIcon,
  speech: AudioModalityIcon,
  music: AudioModalityIcon,
  prompt_refine: TextModalityIcon,
  text: TextModalityIcon,
  default: TextModalityIcon,
};

function ModalityIcon({
  modality,
  className,
}: {
  modality: string;
  className?: string;
}) {
  const Cmp = MODALITY_ICON_MAP[modality] ?? MODALITY_ICON_MAP.default;
  return <Cmp className={className} />;
}

export function FileCard({
  item,
  onOpen,
  onOpenDetails,
  onDelete,
  selected = false,
  onToggleSelect,
  className,
}: Readonly<FileCardProps>) {
  const contentUrl = buildContentUrl(item.outputPath);
  const isImage = item.modality === "image";
  const isAudio = item.modality === "speech" || item.modality === "music";
  const isVideo = item.modality === "video";
  const title = item.title ?? item.inputSummary ?? item.prompt ?? "Sin título";

  function handleCardClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    if (target.closest("[data-no-card-click]")) return;
    onOpen?.(item);
  }

  function handleCardKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen?.(item);
    }
  }

  async function copyUrl() {
    if (!contentUrl) return;
    try {
      await navigator.clipboard.writeText(contentUrl);
    } catch {
      /* ignore */
    }
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          className={cn(
            "group relative flex flex-col overflow-hidden rounded-md border bg-card transition-colors",
            selected
              ? "border-primary ring-2 ring-primary/30"
              : "border-border hover:border-primary/40",
            onOpen && "cursor-pointer",
            className,
          )}
          onClick={handleCardClick}
          role={onOpen ? "button" : undefined}
          tabIndex={onOpen ? 0 : undefined}
          onKeyDown={onOpen ? handleCardKey : undefined}
          aria-label={`${item.modality} · ${title}`}
        >
          {onToggleSelect && (
            <div
              data-no-card-click=""
              className="absolute left-2 top-2 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <Checkbox
                checked={selected}
                onCheckedChange={() => onToggleSelect(item.id)}
                aria-label="Seleccionar"
                className="border-2 bg-background/80 backdrop-blur data-[state=checked]:border-primary"
              />
            </div>
          )}

          <div className="relative aspect-video bg-muted">
            {isImage && contentUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={contentUrl}
                alt={title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
              />
            ) : isAudio && contentUrl ? (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 p-4">
                <div className="flex w-full max-w-[200px] flex-col items-center gap-2">
                  <FileAudio className="h-10 w-10 text-primary" />
                  <audio
                    controls
                    preload="none"
                    className="w-full"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <source src={contentUrl} type={item.outputMimeType ?? "audio/mpeg"} />
                  </audio>
                </div>
              </div>
            ) : isVideo && contentUrl ? (
              <div className="relative h-full w-full bg-black">
                <video
                  src={contentUrl}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-cover"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <ModalityIcon modality={item.modality} className="h-8 w-8 text-muted-foreground" />
              </div>
            )}
            <div className="pointer-events-none absolute right-2 top-2 flex gap-1">
              {selected && (
                <Badge variant="default" className="text-[10px]">
                  <Check className="mr-1 h-3 w-3" /> Seleccionado
                </Badge>
              )}
              <Badge variant="muted" className="bg-background/80 text-[10px] backdrop-blur">
                <ModalityIcon modality={item.modality} className="mr-1 h-3 w-3" />
                {item.modality}
              </Badge>
            </div>
            {contentUrl && (
              <div
                data-no-card-click=""
                className="absolute right-2 bottom-2 flex gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {onOpenDetails && (
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-7 w-7 bg-background/80 backdrop-blur"
                    onClick={() => onOpenDetails(item)}
                    aria-label="Ver detalles"
                    title="Ver detalles"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-1.5 p-3">
            <p className="line-clamp-2 text-xs font-medium leading-tight">{title}</p>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="font-mono">{item.model}</span>
              <span>{formatDate(new Date(item.createdAt))}</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-muted-foreground">
                {formatCurrency(item.estimatedCostUsd)}
              </span>
              {contentUrl && (
                <a
                  data-no-card-click=""
                  href={contentUrl}
                  download={item.outputPath?.split("/").pop()}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
                  aria-label="Descargar"
                >
                  <Download className="h-3 w-3" />
                  <span>Descargar</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {contentUrl && onOpen && (
          <ContextMenuItem onClick={() => onOpen(item)}>
            <Maximize2 className="h-4 w-4" />
            Abrir en visor
          </ContextMenuItem>
        )}
        {contentUrl && onOpenDetails && (
          <ContextMenuItem onClick={() => onOpenDetails(item)}>
            <ModalityIcon modality={item.modality} className="h-4 w-4" />
            Ver detalles
          </ContextMenuItem>
        )}
        {contentUrl && (
          <ContextMenuItem onClick={copyUrl}>
            <Copy className="h-4 w-4" />
            Copiar URL
          </ContextMenuItem>
        )}
        {contentUrl && (
          <ContextMenuItem asChild>
            <a href={contentUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" />
              Abrir en pestaña
            </a>
          </ContextMenuItem>
        )}
        {contentUrl && (
          <ContextMenuItem asChild>
            <a href={contentUrl} download={item.outputPath?.split("/").pop()}>
              <Download className="h-4 w-4" />
              Descargar
            </a>
          </ContextMenuItem>
        )}
        {onDelete && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() => onDelete(item)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}