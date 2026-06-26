"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface LightboxItem {
  id: string;
  src: string;
  alt: string;
  downloadName?: string;
  meta?: string;
}

interface ImageLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: LightboxItem[];
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

/**
 * Visor fullscreen para imágenes. Sin Radix Dialog, construido con overlay propio.
 * Features:
 * - Cierre con Esc, click en backdrop o botón X
 * - Navegación con flechas izquierda/derecha
 * - Zoom +/- y reset (0)
 * - Pan con drag cuando zoom > 1
 * - Toolbar con descargar
 *
 * A11y:
 * - role="dialog" + aria-modal
 * - Focus trap básico (primer foco va al botón cerrar)
 * - Restore focus al cerrar
 */
export function ImageLightbox({
  open,
  onOpenChange,
  items,
  initialIndex = 0,
  onIndexChange,
}: Readonly<ImageLightboxProps>) {
  const [index, setIndex] = React.useState(initialIndex);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState(false);
  const dragStart = React.useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);

  // Reset on open
  React.useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIndex(Math.min(Math.max(initialIndex, 0), Math.max(items.length - 1, 0)));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setZoom(1);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPan({ x: 0, y: 0 });
      // Save currently focused element to restore later
      triggerRef.current = document.activeElement as HTMLElement;
      // Focus the close button
      setTimeout(() => closeButtonRef.current?.focus(), 0);
    } else if (triggerRef.current) {
      // Restore focus
      triggerRef.current.focus();
      triggerRef.current = null;
    }
  }, [open, initialIndex, items.length]);

  // Notify index changes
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

  const zoomIn = () => {
    setZoom((z) => Math.min(z + ZOOM_STEP, MAX_ZOOM));
  };
  const zoomOut = () => {
    setZoom((z) => Math.max(z - ZOOM_STEP, MIN_ZOOM));
    if (zoom <= 1 + ZOOM_STEP) setPan({ x: 0, y: 0 });
  };
  const zoomReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Keyboard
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
          e.preventDefault();
          zoomIn();
          break;
        case "-":
          e.preventDefault();
          zoomOut();
          break;
        case "0":
          e.preventDefault();
          zoomReset();
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, next, prev, zoom]);

  // Wheel zoom
  React.useEffect(() => {
    if (!open) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      if (e.deltaY < 0) zoomIn();
      else zoomOut();
    }
    const el = document.getElementById("lightbox-surface");
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visor de imagen"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm"
    >
      <div
        id="lightbox-surface"
        className="absolute inset-0"
        onClick={(e) => {
          // Click en backdrop cierra (pero no si estamos arrastrando la imagen)
          if (e.target === e.currentTarget && !dragging) close();
        }}
      >
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center",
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
      </div>

      {/* Top-right toolbar */}
      <div className="absolute right-3 top-3 flex items-center gap-1">
        {items.length > 1 && (
          <span className="rounded-md bg-black/60 px-2 py-1 text-xs text-white">
            {index + 1} / {items.length}
          </span>
        )}
        <Button
          ref={closeButtonRef}
          variant="ghost"
          size="icon"
          onClick={close}
          aria-label="Cerrar"
          className="bg-black/40 text-white hover:bg-black/60 hover:text-white"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Bottom toolbar */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-md bg-black/60 p-1">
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
        <span className="px-2 text-xs text-white">{Math.round(zoom * 100)}%</span>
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
        {item.downloadName && (
          <a
            href={item.src}
            download={item.downloadName}
            className="ml-1 flex h-8 w-8 items-center justify-center rounded-md text-white hover:bg-white/10"
            aria-label="Descargar"
          >
            <Download className="h-4 w-4" />
          </a>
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
            className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 text-white hover:bg-black/60 hover:text-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={next}
            aria-label="Siguiente"
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 text-white hover:bg-black/60 hover:text-white"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </>
      )}

      {item.meta && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 rounded-md bg-black/60 px-3 py-1 text-xs text-white">
          {item.meta}
        </div>
      )}
    </div>
  );
}