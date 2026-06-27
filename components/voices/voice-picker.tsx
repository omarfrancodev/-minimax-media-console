"use client";

import * as React from "react";
import { Check, ChevronDown, User, Sparkles, AlertTriangle, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useVoices, type ClonedVoiceRow } from "@/hooks/use-voices";

interface VoicePickerProps {
  value: string | null;
  onChange: (voiceId: string) => void;
  onCloneClick?: () => void;
  onDesignClick?: () => void;
  disabled?: boolean;
  id?: string;
  label?: string;
  /** Cambia este valor para forzar refresh del SWR. */
  refreshKey?: number;
}

/**
 * Combobox de selección de voz con secciones:
 *   - Sistema (5 voces seed)
 *   - Mis voces clonadas (de ClonedVoice, filtradas activas)
 * Voces expiradas se ocultan automáticamente vía lazy expire del endpoint.
 */
export function VoicePicker({
  value,
  onChange,
  onCloneClick,
  onDesignClick,
  disabled,
  id,
  label = "Voz",
  refreshKey = 0,
}: Readonly<VoicePickerProps>) {
  const { system, cloned, refresh, error } = useVoices();
  React.useEffect(() => {
    if (refreshKey > 0) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  const allVoices = [
    ...system.map((s) => ({ kind: "system" as const, voiceId: s.voiceId, name: s.name, lang: s.language })),
    ...cloned.map((c) => ({
      kind: "clone" as const,
      voiceId: c.voiceId,
      name: c.voiceId,
      lang: "—",
      hoursRemaining: c.hoursRemaining,
    })),
  ];
  const selected = allVoices.find((v) => v.voiceId === value);

  async function handleDeleteCloned(voiceId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm(`¿Eliminar la voz clonada ${voiceId}?`)) return;
    await fetch(`/api/minimax/speech/voices/${encodeURIComponent(voiceId)}`, {
      method: "DELETE",
    });
    await refresh();
    if (value === voiceId) onChange("");
  }

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
      )}
      <div className="relative" ref={containerRef}>
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => setOpen(!open)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={cn(
            "flex w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {selected ? (
              <>
                {selected.kind === "system" ? (
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="truncate">{selected.name}</span>
                <Badge variant="muted" className="text-[10px]">
                  {selected.kind === "system" ? "Sistema" : "Clonada"}
                </Badge>
              </>
            ) : (
              <span className="text-muted-foreground">Seleccionar voz…</span>
            )}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>

        {open && (
          <div
            role="listbox"
            className="absolute z-50 mt-1 max-h-80 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-lg"
          >
            {error && (
              <div className="border-b border-border p-2 text-xs text-destructive">
                Error: {error}
              </div>
            )}
            <div className="border-b border-border p-2">
              <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                Sistema
              </p>
              {system.map((s) => (
                <VoiceOption
                  key={s.voiceId}
                  voiceId={s.voiceId}
                  name={s.name}
                  badge={s.language}
                  selected={value === s.voiceId}
                  onClick={() => {
                    onChange(s.voiceId);
                    setOpen(false);
                  }}
                />
              ))}
            </div>
            <div className="border-b border-border p-2">
              <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                Mis voces clonadas
              </p>
              {cloned.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  Aún no has clonado voces.
                </p>
              ) : (
                cloned.map((c) => (
                  <ClonedOption
                    key={c.voiceId}
                    cloned={c}
                    selected={value === c.voiceId}
                    onClick={() => {
                      onChange(c.voiceId);
                      setOpen(false);
                    }}
                    onDelete={(e) => handleDeleteCloned(c.voiceId, e)}
                  />
                ))
              )}
            </div>
            <div className="flex gap-1 border-t border-border p-2">
              {onCloneClick && (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setOpen(false);
                    onCloneClick();
                  }}
                >
                  <User className="h-3 w-3" />
                  Clonar voz
                </Button>
              )}
              {onDesignClick && (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setOpen(false);
                    onDesignClick();
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  Diseñar voz
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function VoiceOption({
  voiceId,
  name,
  badge,
  selected,
  onClick,
}: {
  voiceId: string;
  name: string;
  badge?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-accent",
        selected && "bg-accent",
      )}
    >
      {selected ? (
        <Check className="h-3 w-3 text-primary" />
      ) : (
        <span className="w-3" />
      )}
      <span className="flex-1 truncate">{name}</span>
      {badge && <Badge variant="muted">{badge}</Badge>}
    </button>
  );
}

function ClonedOption({
  cloned,
  selected,
  onClick,
  onDelete,
}: {
  cloned: ClonedVoiceRow;
  selected: boolean;
  onClick: () => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  const expiringSoon = cloned.hoursRemaining < 24;
  return (
    <div
      className={cn(
        "group flex items-center gap-1 rounded-sm hover:bg-accent",
        selected && "bg-accent",
      )}
    >
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onClick={onClick}
        className="flex flex-1 items-center gap-2 px-2 py-1.5 text-left text-xs"
      >
        {selected ? (
          <Check className="h-3 w-3 text-primary" />
        ) : (
          <span className="w-3" />
        )}
        <span className="flex-1 truncate font-mono">{cloned.voiceId}</span>
        {expiringSoon && (
          <Badge variant="warning" className="text-[10px]">
            <AlertTriangle className="mr-1 h-3 w-3" />
            {cloned.hoursRemaining}h
          </Badge>
        )}
        {!expiringSoon && (
          <Badge variant="muted" className="text-[10px]">
            {cloned.hoursRemaining}h
          </Badge>
        )}
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Eliminar voz"
        className="mr-1 rounded p-1 text-muted-foreground opacity-0 hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  );
}