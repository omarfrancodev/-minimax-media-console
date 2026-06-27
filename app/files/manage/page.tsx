"use client";

import * as React from "react";
import { FolderOpen, Trash2, RefreshCw, AlertCircle, ExternalLink, FileText, HardDriveDownload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLocalFiles, type LocalFileRowAdmin } from "@/hooks/use-local-files";

const PURPOSES = [
  { value: "all", label: "Todos" },
  { value: "image", label: "image" },
  { value: "video", label: "video" },
  { value: "audio", label: "audio" },
  { value: "music", label: "music" },
  { value: "upload", label: "upload" },
  { value: "voice_clone", label: "voice_clone" },
  { value: "general", label: "general" },
];

function formatSize(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function sourceTone(source: string): "info" | "muted" {
  return source === "minimax-upload" ? "info" : "muted";
}

export default function FilesManagePage() {
  const [purpose, setPurpose] = React.useState<string>("all");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [backfillResult, setBackfillResult] = React.useState<{
    scanned: number;
    created: number;
    skipped: number;
  } | null>(null);
  const [backfilling, setBackfilling] = React.useState(false);
  const { items, total, isLoading, error, refresh } = useLocalFiles({
    purpose: purpose === "all" ? undefined : purpose,
    take: 200,
  });

  async function handleBackfill() {
    setBackfilling(true);
    setBackfillResult(null);
    try {
      const res = await fetch("/api/minimax/local-files/backfill", {
        method: "POST",
      });
      const data = await res.json();
      if (data.ok) {
        setBackfillResult(data.data);
        await refresh();
      } else {
        alert(`Error: ${data.error?.message ?? "backfill falló"}`);
      }
    } finally {
      setBackfilling(false);
    }
  }

  async function handleDelete(item: LocalFileRowAdmin) {
    if (
      !confirm(
        `¿Eliminar "${item.originalName ?? item.localPath}"?\n\nEsto borra el registro y (si es local) el archivo del storage. No se puede deshacer.`,
      )
    ) {
      return;
    }
    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/minimax/local-files/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(`Error: ${data.error?.message ?? "no se pudo eliminar"}`);
      } else {
        await refresh();
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/files" className="hover:underline">
            Archivos
          </a>
          <span>/</span>
          <span className="text-foreground">Gestión</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FolderOpen className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Gestión de archivos</h1>
          <Badge variant="muted" className="ml-2">
            admin
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Vista administrativa de los archivos rastreados por la app (uploads al
          provider + outputs en storage). Para ver las generaciones multimedia, ve a{" "}
          <a href="/files" className="font-medium text-primary hover:underline">
            Archivos
          </a>
          .
        </p>
      </header>

      <Separator />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs
          value={purpose}
          onValueChange={setPurpose}
        >
          <TabsList>
            {PURPOSES.map((p) => (
              <TabsTrigger key={p.value} value={p.value}>
                {p.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {total} {total === 1 ? "archivo" : "archivos"}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleBackfill}
            disabled={backfilling}
            title="Escanea ./storage/ y registra archivos sin entrada en LocalFile"
          >
            {backfilling ? (
              <>
                <RefreshCw className="h-3 w-3 animate-spin" />
                Sincronizando…
              </>
            ) : (
              <>
                <HardDriveDownload className="h-3 w-3" />
                Sincronizar con disco
              </>
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw className="h-3 w-3" />
            Refrescar
          </Button>
        </div>
      </div>

      {backfillResult && (
        <Alert>
          <HardDriveDownload />
          <AlertTitle>Sincronización completada</AlertTitle>
          <AlertDescription className="text-xs">
            Escaneados: <span className="font-mono">{backfillResult.scanned}</span> · Creados:{" "}
            <span className="font-mono">{backfillResult.created}</span> · Ya existían:{" "}
            <span className="font-mono">{backfillResult.skipped}</span>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Error al cargar</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading && items.length === 0 ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <FileText className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No hay archivos con este filtro.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Tamaño</TableHead>
                  <TableHead>Creado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      <div className="max-w-xs">
                        <p className="truncate font-mono text-xs">
                          {f.originalName ?? f.localPath}
                        </p>
                        {f.mimeType && (
                          <p className="truncate text-[10px] text-muted-foreground">
                            {f.mimeType}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="muted">{f.purpose}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={sourceTone(f.source)}>{f.source}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatSize(f.sizeBytes)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(f.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!f.localPath.startsWith("remote://") && (
                          <a
                            href={`/api/minimax/files/content?path=${encodeURIComponent(f.localPath)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Abrir"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(f)}
                          disabled={deletingId === f.id}
                          aria-label="Eliminar"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          {deletingId === f.id ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}