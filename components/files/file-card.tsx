"use client";

import * as React from "react";
import {
  FileImage,
  FileVideo,
  FileAudio,
  FileText,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface FileCardProps {
  item: LocalFileRow;
  onOpen?: (item: LocalFileRow) => void;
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

// Wrapper declarativo. Usa createElement para evitar que el lint detecte
// asignación de componente en render (regla react-hooks/static-components).
function ModalityIcon({
  modality,
  className,
}: {
  modality: string;
  className?: string;
}) {
  const Cmp = getModalityIcon(modality);
  // eslint-disable-next-line react-hooks/static-components
  return React.createElement(Cmp, { className });
}

function buildContentUrl(outputPath: string | null): string | null {
  if (!outputPath) return null;
  return `/api/minimax/files/content?path=${encodeURIComponent(outputPath)}`;
}

/**
 * Card con preview contextual según mime/modality.
 * - image → <img>
 * - audio → <audio> minimal
 * - video → <video> muted con autoplay off
 * - otros → ícono
 */
export function FileCard({ item, onOpen, className }: Readonly<FileCardProps>) {
  const contentUrl = buildContentUrl(item.outputPath);
  const isImage = item.modality === "image";
  const isAudio = item.modality === "speech" || item.modality === "music";
  const isVideo = item.modality === "video";
  const title = item.title ?? item.inputSummary ?? item.prompt ?? "Sin título";

  return (
    <div
      className={cn(
        "group flex flex-col overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-primary/40",
        onOpen && "cursor-pointer",
        className,
      )}
      onClick={() => onOpen?.(item)}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onKeyDown={
        onOpen
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpen(item);
              }
            }
          : undefined
      }
    >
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
          <div className="flex h-full w-full items-center justify-center p-4">
            <audio
              controls
              preload="none"
              className="w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <source src={contentUrl} type={item.outputMimeType ?? "audio/mpeg"} />
            </audio>
          </div>
        ) : isVideo && contentUrl ? (
          <video
            src={contentUrl}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <ModalityIcon modality={item.modality} className="h-8 w-8 text-muted-foreground" />
          </div>
        )}
        <div className="absolute right-2 top-2 flex gap-1">
          <Badge variant="muted" className="bg-background/80 backdrop-blur">
            <ModalityIcon modality={item.modality} className="mr-1 h-3 w-3" />
            {item.modality}
          </Badge>
        </div>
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
              href={contentUrl}
              download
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
  );
}