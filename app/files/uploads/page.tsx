"use client";

import { FolderOpen, Cloud, Hash, Calendar, FileText, AlertCircle, RefreshCw, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocalFiles, type LocalFileRowAdmin } from "@/hooks/use-local-files";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function UploadCard({ f }: { f: LocalFileRowAdmin }) {
  return (
    <article className="rounded-md border border-border bg-card p-3 text-sm">
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Cloud className="h-4 w-4 shrink-0 text-info" />
          <p className="truncate font-mono text-xs">{f.originalName ?? f.localPath}</p>
        </div>
        <Badge variant="info" className="text-[10px]">
          {f.purpose}
        </Badge>
      </header>
      <dl className="mt-2 space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Hash className="h-3 w-3" />
          <span className="font-mono">{f.externalFileId ?? "—"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3 w-3" />
          <span>{formatDate(f.createdAt)}</span>
        </div>
        <div>{f.mimeType ?? "—"} · {formatSize(f.sizeBytes)}</div>
      </dl>
      {!f.localPath.startsWith("remote://") && (
        <div className="mt-2">
          <a
            href={`/api/minimax/files/content?path=${encodeURIComponent(f.localPath)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            Ver archivo
          </a>
        </div>
      )}
    </article>
  );
}

export default function FilesUploadsPage() {
  const { items, total, isLoading, error, refresh } = useLocalFiles({
    source: "minimax-upload",
    take: 100,
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/files" className="hover:underline">
            Archivos
          </a>
          <span>/</span>
          <span className="text-foreground">Uploads a MiniMax</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FolderOpen className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Uploads a MiniMax</h1>
          <Badge variant="muted" className="ml-2">
            file_id tracking
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Lista de archivos subidos al provider (vía{" "}
          <code className="rounded bg-muted px-1 font-mono text-xs">/api/minimax/files/upload</code>
          ). Cada item guarda el <code className="font-mono">file_id</code> que después
          puedes pasar a image i2i, video i2v, voice clone, etc.
        </p>
      </header>

      <Separator />

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {total} {total === 1 ? "archivo subido" : "archivos subidos"}
        </span>
        <Button variant="outline" size="sm" onClick={() => void refresh()}>
          <RefreshCw className="h-3 w-3" />
          Refrescar
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Error al cargar</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading && items.length === 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-muted-foreground" />
              Sin uploads registrados
            </CardTitle>
            <CardDescription>
              Cuando subas un archivo a MiniMax (voice clone, i2i, i2v, etc.) aparecerá
              aquí con su <code className="font-mono">file_id</code>.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <UploadCard key={f.id} f={f} />
          ))}
        </div>
      )}
    </div>
  );
}