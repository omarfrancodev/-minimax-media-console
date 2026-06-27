"use client";

import * as React from "react";
import {
  ExternalLink,
  Calendar,
  Hash,
  FileText,
  HardDrive,
  Layers,
  Copy,
  Check,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface FileDetailSheetProps {
  item: LocalFileRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenInViewer?: (item: LocalFileRow) => void;
  onDelete?: (item: LocalFileRow) => void;
}

function formatSize(bytes: number | string | null | undefined): string {
  if (bytes == null) return "—";
  const n = typeof bytes === "string" ? Number(bytes) : bytes;
  if (Number.isNaN(n) || !n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function buildContentUrl(path: string | null): string | null {
  if (!path) return null;
  return `/api/minimax/files/content?path=${encodeURIComponent(path)}`;
}

/**
 * Panel de detalle en modo "solo lectura".
 *
 * Política: este panel NO contiene acciones (descargar, abrir en pestaña,
 * eliminar). Esas acciones viven en:
 *   - Card de cada archivo (botón contextual).
 *   - Context menu (clic derecho).
 *   - Bulk actions toolbar (cuando hay selección).
 *
 * Aquí mostramos únicamente metadatos, con un ancho cómodo (≥35% del
 * viewport) para que la lectura no quede comprimida.
 */
export function FileDetailSheet({
  item,
  open,
  onOpenChange,
}: Readonly<FileDetailSheetProps>) {
  const [copied, setCopied] = React.useState(false);
  const contentUrl = item ? buildContentUrl(item.outputPath) : null;

  React.useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCopied(false);
    }
  }, [open, item?.id]);

  async function copyUrl() {
    if (!contentUrl) return;
    try {
      await navigator.clipboard.writeText(contentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* sm:max-w-md ≈ 448px. Para garantizar ≥35% del viewport
          independientemente del tamaño, usamos w-[min(560px,40vw)] en
          pantallas ≥ sm. */}
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:w-[min(560px,40vw)] sm:max-w-none">
        {item ? (
          <>
            <SheetHeader className="space-y-2 border-b border-border p-5">
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <SheetTitle className="line-clamp-2 text-base">
                    {item.title ?? item.inputSummary ?? item.outputPath ?? "Sin título"}
                  </SheetTitle>
                  <SheetDescription className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                    <Badge variant="muted">{item.modality}</Badge>
                    <span className="font-mono text-[10px]">{item.model}</span>
                    {item.outputMimeType && (
                      <Badge variant="outline" className="text-[10px]">
                        {item.outputMimeType}
                      </Badge>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto p-5">
              <dl className="space-y-4">
                <MetaRow
                  icon={<Layers className="h-3.5 w-3.5" />}
                  label="Path local"
                >
                  {item.outputPath ? (
                    <code className="break-all font-mono text-[11px]">
                      {item.outputPath}
                    </code>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </MetaRow>

                {item.outputUrl && (
                  <MetaRow
                    icon={<ExternalLink className="h-3.5 w-3.5" />}
                    label="URL remota"
                  >
                    <a
                      href={item.outputUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-[11px] text-primary hover:underline"
                    >
                      {item.outputUrl}
                    </a>
                  </MetaRow>
                )}

                <MetaRow
                  icon={<Hash className="h-3.5 w-3.5" />}
                  label="Generation ID"
                >
                  <code className="font-mono text-[11px]">{item.id}</code>
                </MetaRow>

                {item.prompt && (
                  <MetaRow
                    icon={<FileText className="h-3.5 w-3.5" />}
                    label="Prompt"
                  >
                    <span className="text-xs leading-relaxed">{item.prompt}</span>
                  </MetaRow>
                )}

                {item.refinedPrompt && (
                  <MetaRow
                    icon={<FileText className="h-3.5 w-3.5" />}
                    label="Prompt refinado"
                  >
                    <pre className="whitespace-pre-wrap break-all rounded-md bg-muted/40 p-2.5 font-mono text-[10px] leading-relaxed">
                      {item.refinedPrompt}
                    </pre>
                  </MetaRow>
                )}

                <MetaRow
                  icon={<Calendar className="h-3.5 w-3.5" />}
                  label="Creado"
                >
                  <span className="text-xs">{formatDate(new Date(item.createdAt))}</span>
                </MetaRow>

                <MetaRow
                  icon={<HardDrive className="h-3.5 w-3.5" />}
                  label="Estado"
                >
                  <Badge
                    variant={
                      item.status === "completed"
                        ? "success"
                        : item.status === "failed"
                          ? "destructive"
                          : "muted"
                    }
                  >
                    {item.status}
                  </Badge>
                </MetaRow>

                <MetaRow
                  icon={<HardDrive className="h-3.5 w-3.5" />}
                  label="Costo estimado"
                >
                  <span className="font-mono text-xs">
                    {formatCurrency(item.estimatedCostUsd)}
                  </span>
                </MetaRow>

                {contentUrl && (
                  <>
                    <Separator className="my-4" />
                    <div className="space-y-2">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        URL del archivo
                      </p>
                      <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 p-2">
                        <code className="flex-1 truncate font-mono text-[10px]">
                          {contentUrl}
                        </code>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={copyUrl}
                          aria-label="Copiar URL"
                          title="Copiar URL"
                        >
                          {copied ? (
                            <Check className="h-3 w-3 text-success" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </dl>
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
            Selecciona un archivo para ver detalles.
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MetaRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] items-start gap-3 text-xs">
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="font-medium">{label}</span>
      </dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}