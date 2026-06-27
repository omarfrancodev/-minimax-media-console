"use client";

import { useState } from "react";
import { Music, FileMusic, AlertCircle, FolderOpen, Sparkles, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { FilePickerDialog } from "@/components/files/file-picker-dialog";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface UploadResponse {
  ok: boolean;
  data?: { fileId: number };
  error?: { kind: string; message: string };
}

interface MusicResponse {
  ok: boolean;
  generationId?: string;
  audio?: { localPath: string | null; sizeBytes: number | null; remoteUrl: string | null };
  error?: { kind: string; message: string };
}

/**
 * /music/cover: placeholder que guía al usuario a /music/generate.
 *
 * En esta versión no construimos el flujo completo de cover (que requiere
 * subir el audio de referencia y esperar más tiempo). La página documenta
 * la capability y prepara el terreno para la implementación completa en un
 * PR futuro.
 */
export default function MusicCoverPage() {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<LocalFileRow | null>(null);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("music-cover");
  const [uploading, setUploading] = useState(false);
  const [uploadedFileId, setUploadedFileId] = useState<number | null>(null);
  const [response, setResponse] = useState<MusicResponse | null>(null);
  const [loading, setLoading] = useState(false);

  async function handlePickerSelect(item: LocalFileRow) {
    if (!item.outputPath) return;
    setPickerOpen(false);
    setSelectedFile(item);
    setUploadedFileId(null);
    setResponse(null);
  }

  async function uploadAndGenerate() {
    if (!selectedFile?.outputPath || !prompt.trim()) return;
    setUploading(true);
    try {
      // 1. Descargar el archivo local como Blob
      const blob = await fetch(
        `/api/minimax/files/content?path=${encodeURIComponent(selectedFile.outputPath)}`,
      ).then((r) => r.blob());
      // 2. Subirlo al provider
      const fd = new FormData();
      fd.append("file", blob, selectedFile.outputPath.split("/").pop() ?? "ref.mp3");
      fd.append("purpose", "general");
      const uploadRes = await fetch("/api/minimax/files/upload", {
        method: "POST",
        body: fd,
      });
      const uploadData: UploadResponse = await uploadRes.json();
      if (!uploadData.ok || !uploadData.data?.fileId) {
        setResponse({
          ok: false,
          error: uploadData.error ?? { kind: "provider_error", message: "upload failed" },
        });
        return;
      }
      setUploadedFileId(uploadData.data.fileId);
      // 3. Llamar al endpoint de música con model=music-cover
      setLoading(true);
      const res = await fetch("/api/minimax/music/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          model,
          referenceAudioFileId: uploadData.data.fileId,
        }),
      });
      const data: MusicResponse = await res.json();
      setResponse(data);
    } catch (e) {
      setResponse({
        ok: false,
        error: { kind: "provider_error", message: e instanceof Error ? e.message : "Error" },
      });
    } finally {
      setUploading(false);
      setLoading(false);
    }
  }

  const canGenerate = !!selectedFile && !!prompt.trim();

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/music" className="hover:underline">
            Música
          </a>
          <span>/</span>
          <span className="text-foreground">Music cover</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Music className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Music cover</h1>
          <Badge variant="muted" className="ml-2">
            music-cover
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Crea un cover usando un audio de referencia. Sube o elige un audio (6s-6min,
          máx 50MB) y describe el estilo que quieres. Para generar sin referencia, usa{" "}
          <a href="/music/generate" className="font-medium text-primary hover:underline">
            text-to-music
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="music" />

      <Card>
        <CardHeader>
          <CardTitle>Audio de referencia</CardTitle>
          <CardDescription>Elige un audio ya generado o sube uno nuevo</CardDescription>
        </CardHeader>
        <CardContent>
          {selectedFile ? (
            <div className="flex items-center justify-between rounded-md border border-border bg-card p-3">
              <div className="flex min-w-0 items-center gap-3">
                <FileMusic className="h-5 w-5 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {selectedFile.title ?? selectedFile.outputPath}
                  </p>
                  <p className="text-xs text-muted-foreground">{selectedFile.modality}</p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => setSelectedFile(null)}>
                Cambiar
              </Button>
            </div>
          ) : (
            <Button variant="outline" onClick={() => setPickerOpen(true)}>
              <FolderOpen className="h-3.5 w-3.5" />
              Elegir de mis archivos
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Estilo del cover</CardTitle>
            <CardDescription>Describe cómo quieres transformar la referencia</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">Estilo</Label>
              <Textarea
                id="prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Versión reggae del audio original, vocal femenina"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Modelo</Label>
              <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="music-cover">music-cover (recomendado)</option>
                <option value="music-cover-free">music-cover-free</option>
              </Select>
            </div>

            <Separator />

            <Button
              onClick={uploadAndGenerate}
              disabled={!canGenerate || uploading || loading}
              className="w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Subiendo referencia…
                </>
              ) : loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Generando cover…
                </>
              ) : (
                <>
                  <Sparkles />
                  Generar cover
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Cover generado</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-12 w-full rounded-md" />
              </div>
            )}

            {!loading && !response && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Music className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">El cover aparecerá aquí.</p>
              </div>
            )}

            {response && !response.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{response.error?.message}</AlertDescription>
              </Alert>
            )}

            {response?.ok && response.audio && (
              <div className="space-y-3">
                <Badge variant="success">
                  <Sparkles className="mr-1 h-3 w-3" />
                  Cover generado
                </Badge>
                {response.audio.localPath ? (
                  <div className="rounded-md border border-border bg-muted/40 p-3">
                    <audio
                      controls
                      className="w-full"
                      src={`/api/minimax/files/content?path=${encodeURIComponent(response.audio.localPath)}`}
                    >
                      <track kind="captions" />
                    </audio>
                  </div>
                ) : response.audio.remoteUrl ? (
                  <audio controls className="w-full" src={response.audio.remoteUrl}>
                    <track kind="captions" />
                  </audio>
                ) : null}
              </div>
            )}

            {uploadedFileId && (
              <p className="font-mono text-[10px] text-muted-foreground">
                file_id: {uploadedFileId}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <FilePickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handlePickerSelect}
        accept="audio"
        title="Elegir audio de referencia"
      />
    </div>
  );
}