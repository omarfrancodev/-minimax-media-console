"use client";

import * as React from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Music,
  Video as VideoIcon,
  Image as ImageIcon,
  FileText,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface MediaViewerItem {
  id: string;
  /** URL pública o ruta del BFF de archivos. */
  src: string;
  alt: string;
  /** Tipo de medio; determina qué reproductor usar. */
  kind: "image" | "audio" | "video";
  downloadName?: string;
  meta?: string;
  /** mime type opcional (útil para <video>/<audio>). */
  mimeType?: string;
}

interface MediaViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: MediaViewerItem[];
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

/**
 * Visor integrado fullscreen para image / audio / video.
 *
 * Imagen: zoom + pan + navegación con flechas.
 * Audio: reproductor con controles.
 * Video: reproductor con poster, controles, fullscreen nativo.
 *
 * Keyboard:
 *   - Esc: cerrar
 *   - ← / →: navegar entre items
 *   - + / - / 0: zoom in/out/reset (solo imagen)
 */
export function MediaViewer({
  open,
  onOpenChange,
  items,
  initialIndex = 0,
  onIndexChange,
}: Readonly<MediaViewerProps>) {
  const [index, setIndex] = React.useState(initialIndex);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState(false);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const dragStart = React.useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  React.useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIndex(Math.min(Math.max(initialIndex, 0), Math.max(items.length - 1, 0)));
       
      setZoom(1);
       
      setPan({ x: 0, y: 0 });
      triggerRef.current = document.activeElement as HTMLElement;
      setTimeout(() => closeButtonRef.current?.focus(), 0);
    } else if (triggerRef.current) {
      triggerRef.current.focus();
      triggerRef.current = null;
    }
  }, [open, initialIndex, items.length]);

  React.useEffect(() => {
    onIndexChange?.(index);
  }, [index, onIndexChange]);

  const item = items[index];

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const next = React.useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIndex((i) => (items.length === 0 ? 0 : (i + 1) % items.length));
  }, [items.length]);
  const prev = React.useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIndex((i) => (items.length === 0 ? 0 : (i - 1 + items.length) % items.length));
  }, [items.length]);

  const zoomIn = () => setZoom((z) => Math.min(z + ZOOM_STEP, MAX_ZOOM));
  const zoomOut = () => {
    setZoom((z) => Math.max(z - ZOOM_STEP, MIN_ZOOM));
    if (zoom <= MIN_ZOOM + ZOOM_STEP) setPan({ x: 0, y: 0 });
  };
  const zoomReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      switch (e.key) {
        case "Escape":
          e.preventDefault();
          close();
          break;
        case "ArrowRight":
          e.preventDefault();
          next();
          break;
        case "ArrowLeft":
          e.preventDefault();
          prev();
          break;
        case "+":
        case "=":
          if (item?.kind === "image") {
            e.preventDefault();
            zoomIn();
          }
          break;
        case "-":
          if (item?.kind === "image") {
            e.preventDefault();
            zoomOut();
          }
          break;
        case "0":
          if (item?.kind === "image") {
            e.preventDefault();
            zoomReset();
          }
          break;
      }
    }
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  }, [open, close, next, prev, item?.kind, zoom]);

  if (!open || !item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[95vw] border-none bg-black/95 p-0 text-white sm:max-w-[95vw]"
      >
        <DialogTitle className="sr-only">{item.alt}</DialogTitle>
        <div className="relative flex h-[90vh] w-full flex-col">
          {/* Top bar */}
          <div className="absolute right-3 top-3 z-20 flex items-center gap-2">
            {items.length > 1 && (
              <Badge variant="secondary" className="bg-black/60 text-white">
                {index + 1} / {items.length}
              </Badge>
            )}
            {item.kind === "image" && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={zoomOut}
                  aria-label="Zoom out"
                  className="text-white hover:bg-white/10 hover:text-white"
                  disabled={zoom <= MIN_ZOOM}
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <span className="rounded bg-black/60 px-2 py-1 text-xs">
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={zoomIn}
                  aria-label="Zoom in"
                  className="text-white hover:bg-white/10 hover:text-white"
                  disabled={zoom >= MAX_ZOOM}
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={zoomReset}
                  aria-label="Reset zoom"
                  className="text-white hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </>
            )}
            {item.downloadName && (
              <a
                href={item.src}
                download={item.downloadName}
                aria-label="Descargar"
                className="flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/10"
              >
                <Download className="h-4 w-4" />
              </a>
            )}
            <Button
              ref={closeButtonRef}
              variant="ghost"
              size="icon"
              onClick={close}
              aria-label="Cerrar"
              className="text-white hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Item type indicator */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-2">
            <Badge variant="secondary" className="bg-black/60 text-white">
              {item.kind === "image" && <ImageIcon className="mr-1 h-3 w-3" />}
              {item.kind === "audio" && <Music className="mr-1 h-3 w-3" />}
              {item.kind === "video" && <VideoIcon className="mr-1 h-3 w-3" />}
              {item.kind}
            </Badge>
            {item.meta && (
              <span className="rounded bg-black/60 px-2 py-1 text-xs text-white">
                {item.meta}
              </span>
            )}
          </div>

          {/* Content */}
          <div className="flex flex-1 items-center justify-center overflow-hidden">
            {item.kind === "image" && (
              <div
                className={cn(
                  "flex h-full w-full items-center justify-center",
                  dragging ? "cursor-grabbing" : zoom > 1 ? "cursor-grab" : "cursor-default",
                )}
                onMouseDown={(e) => {
                  if (zoom <= 1) return;
                  setDragging(true);
                  dragStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
                }}
                onMouseMove={(e) => {
                  if (!dragging || !dragStart.current) return;
                  setPan({
                    x: dragStart.current.px + (e.clientX - dragStart.current.x),
                    y: dragStart.current.py + (e.clientY - dragStart.current.y),
                  });
                }}
                onMouseUp={() => {
                  setDragging(false);
                  dragStart.current = null;
                }}
                onMouseLeave={() => {
                  setDragging(false);
                  dragStart.current = null;
                }}
                onWheel={(e) => {
                  e.preventDefault();
                  if (e.deltaY < 0) zoomIn();
                  else zoomOut();
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.src}
                  alt={item.alt}
                  className="max-h-full max-w-full select-none transition-transform"
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transition: dragging ? "none" : "transform 0.15s ease-out",
                  }}
                  draggable={false}
                />
              </div>
            )}

            {item.kind === "audio" && (
              <div className="flex w-full max-w-2xl flex-col items-center gap-4 px-6">
                <div className="flex h-32 w-32 items-center justify-center rounded-full bg-white/5">
                  <Music className="h-16 w-16 text-white/60" />
                </div>
                <p className="line-clamp-2 text-center text-sm font-medium text-white/90">
                  {item.alt}
                </p>
                <audio
                  controls
                  autoPlay
                  className="w-full"
                  src={item.src}
                >
                  <track kind="captions" />
                </audio>
                {item.downloadName && (
                  <a
                    href={item.src}
                    download={item.downloadName}
                    className="flex items-center gap-1 text-xs text-white/70 hover:text-white"
                  >
                    <Download className="h-3 w-3" />
                    {item.downloadName}
                  </a>
                )}
              </div>
            )}

            {item.kind === "video" && (
              <video
                key={item.id}
                controls
                autoPlay
                className="max-h-full max-w-full"
                src={item.src}
                poster={undefined}
              >
                <track kind="captions" />
              </video>
            )}
          </div>

          {/* Navigation arrows */}
          {items.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={prev}
                aria-label="Anterior"
                className="absolute left-3 top-1/2 z-20 -translate-y-1/2 bg-black/40 text-white hover:bg-black/60 hover:text-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={next}
                aria-label="Siguiente"
                className="absolute right-3 top-1/2 z-20 -translate-y-1/2 bg-black/40 text-white hover:bg-black/60 hover:text-white"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </>
          )}

          {/* Item name bottom bar */}
          <div className="absolute bottom-3 left-1/2 z-20 max-w-[80%] -translate-x-1/2 truncate rounded-md bg-black/60 px-3 py-1.5 text-xs text-white">
            {item.alt}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function inferMediaKind(mime: string | null | undefined, modality: string): MediaViewerItem["kind"] {
  if (modality === "image") return "image";
  if (modality === "video") return "video";
  if (modality === "speech" || modality === "music") return "audio";
  if (mime?.startsWith("image/")) return "image";
  if (mime?.startsWith("video/")) return "video";
  if (mime?.startsWith("audio/")) return "audio";
  return "image";
}