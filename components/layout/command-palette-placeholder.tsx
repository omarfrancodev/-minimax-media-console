"use client";

import * as React from "react";
import { Command } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Placeholder para command palette (⌘K).
 * Implementación futura: navegación rápida, acciones, búsqueda global.
 * Por ahora solo muestra el botón y abre un dialog vacío de "coming soon".
 */
export function CommandPalettePlaceholder() {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape" && open) setOpen(false);
    }
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label="Abrir command palette"
        className="hidden gap-1.5 px-2 text-xs text-muted-foreground md:inline-flex"
      >
        <Command className="h-3.5 w-3.5" />
        <span>⌘K</span>
      </Button>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-24 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-lg border border-border bg-background shadow-xl">
            <div className="border-b border-border p-3 text-sm">
              <p className="font-medium">Command palette</p>
              <p className="text-xs text-muted-foreground">
                Próximamente: navegación rápida, búsqueda global, acciones.
              </p>
            </div>
            <div className="p-3 text-xs text-muted-foreground">
              <p>Presiona <kbd className="rounded border border-border bg-muted px-1 py-0.5">Esc</kbd> para cerrar.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}