"use client";

import { useRef, useState } from "react";
import { Video, Loader2, AlertCircle, Download, ImagePlus, X, FolderOpen, Rocket, CheckCircle2, Activity } from "lucide-react";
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
import { VideoProbeBanner } from "@/components/capability/video-probe-banner";
import { FilePickerDialog } from "@/components/files/file-picker-dialog";
import { useVideoTask } from "@/hooks/use-video-task";
import { MINIMAX_MODELS, VIDEO_DURATIONS, VIDEO_RESOLUTIONS } from "@/lib/minimax/models";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface CreateResponse {
  ok: boolean;
  generationId?: string;
  taskId?: string;
  error?: { kind: string; message: string };
}

interface DownloadResponse {
  ok: boolean;
  localPath?: string;
  error?: { kind: string; message: string };
}

interface UploadResponse {
  ok: boolean;
  data?: { fileId: number };
  error?: { kind: string; message: string };
}

const I2V_MODELS = ["I2V-01", "I2V-01-live", "I2V-01-Director", "MiniMax-Hailuo-2.3", "MiniMax-Hailuo-2.3-Fast"];

export default function I2VPage() {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<string>("I2V-01-Director");
  const [duration, setDuration] = useState<6 | 10>(6);
  const [resolution, setResolution] = useState<"768P" | "1080P">("768P");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createResp, setCreateResp] = useState<CreateResponse | null>(null);
  const [downloadResp, setDownloadResp] = useState<DownloadResponse | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const taskId = createResp?.taskId ?? null;
  const { status, fileId, isTerminal } = useVideoTask(taskId, { refreshInterval: 6000 });

  function handleFileSelect(f: File) {
    if (!f.type.startsWith("image/")) return;
    setImageFile(f);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImagePreview(reader.result);
    };
    reader.readAsDataURL(f);
  }

  function handlePickerSelect(item: LocalFileRow) {
    const path = item.outputPath;
    if (!path) return;
    setPickerOpen(false);
    const url = `/api/minimax/files/content?path=${encodeURIComponent(path)}`;
    void fetch(url)
      .then((r) => r.blob())
      .then((blob) => {
        const f = new File([blob], path.split("/").pop() ?? "ref.png", {
          type: item.outputMimeType ?? "image/png",
        });
        handleFileSelect(f);
      });
  }

  async function uploadImage(): Promise<number | null> {
    if (!imageFile) return null;
    const fd = new FormData();
    fd.append("file", imageFile);
    fd.append("purpose", "video_generation");
    const res = await fetch("/api/minimax/files/upload", { method: "POST", body: fd });
    const data: UploadResponse = await res.json();
    if (data.ok && data.data?.fileId !== undefined) return data.data.fileId;
    return null;
  }

  async function createTask() {
    if (!prompt.trim() || !imageFile) return;
    setSubmitting(true);
    setCreateResp(null);
    setDownloadResp(null);
    try {
      const fileId = await uploadImage();
      if (!fileId) {
        setCreateResp({
          ok: false,
          error: { kind: "provider_error", message: "No se pudo subir la imagen al provider" },
        });
        return;
      }
      const res = await fetch("/api/minimax/video/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          model,
          duration,
          resolution,
          sourceKind: "first_frame",
          firstFrameFileId: fileId,
          confirmConsumption: true,
        }),
      });
      const data: CreateResponse = await res.json();
      setCreateResp(data);
    } catch (e) {
      setCreateResp({
        ok: false,
        error: { kind: "provider_error", message: e instanceof Error ? e.message : "Error" },
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function downloadTask() {
    if (!taskId) return;
    setDownloading(true);
    try {
      const res = await fetch(`/api/minimax/video/tasks/${taskId}/download`, {
        method: "POST",
      });
      const data: DownloadResponse = await res.json();
      setDownloadResp(data);
    } finally {
      setDownloading(false);
    }
  }

  const canCreate = !!imageFile && !!prompt.trim();

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/video" className="hover:underline">
            Video
          </a>
          <span>/</span>
          <span className="text-foreground">Image-to-video</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImagePlus className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Image-to-video</h1>
          <Badge variant="muted" className="ml-2">
            I2V
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Genera un video a partir de una imagen de inicio. Para videos sin imagen, usa{" "}
          <a href="/video/t2v" className="font-medium text-primary hover:underline">
            text-to-video
          </a>
          . Necesitas un{" "}
          <a href="/video/probe" className="font-medium text-primary hover:underline">
            probe exitoso
          </a>{" "}
          antes.
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="video" />
      <VideoProbeBanner />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-primary" />
              Imagen de inicio (first frame)
            </span>
            {imagePreview && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setImageFile(null);
                  setImagePreview(null);
                }}
                aria-label="Quitar imagen"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </CardTitle>
          <CardDescription>JPG, JPEG, PNG o WebP. Tamaño menor a 20MB.</CardDescription>
        </CardHeader>
        <CardContent>
          {imagePreview ? (
            <div className="mx-auto max-w-md overflow-hidden rounded-md border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="first frame" className="w-full" />
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                Subir imagen
              </Button>
              <Button variant="outline" onClick={() => setPickerOpen(true)}>
                <FolderOpen className="h-3.5 w-3.5" />
                Desde mis archivos
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelect(f);
                }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Prompt + parámetros</CardTitle>
            <CardDescription>Cómo quieres que evolucione la imagen</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">Prompt</Label>
              <Textarea
                id="prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="La imagen se mueve hacia adelante, [Push in], el personaje sonríe"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo I2V</Label>
                <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                  {I2V_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duración</Label>
                <Select
                  id="duration"
                  value={String(duration)}
                  onChange={(e) => setDuration(Number(e.target.value) as 6 | 10)}
                >
                  {VIDEO_DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}s
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="resolution">Resolución</Label>
                <Select
                  id="resolution"
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as "768P" | "1080P")}
                >
                  {VIDEO_RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <Separator />

            <Button onClick={createTask} disabled={!canCreate || submitting} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Subiendo + creando…
                </>
              ) : (
                <>
                  <Rocket />
                  Generar video desde imagen
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tarea</CardTitle>
            <CardDescription>Estado de la generación</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!createResp && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Video className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">Sube imagen + prompt para empezar.</p>
              </div>
            )}

            {createResp && !createResp.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{createResp.error?.message}</AlertDescription>
              </Alert>
            )}

            {createResp?.ok && createResp.taskId && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={isTerminal ? "success" : "info"}>
                    {isTerminal ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <Activity className="mr-1 h-3 w-3" />}
                    {status ?? "queued"}
                  </Badge>
                  {fileId && <Badge variant="outline">file_id: {fileId}</Badge>}
                </div>
                <p className="font-mono text-[10px] text-muted-foreground">
                  task: {createResp.taskId}
                </p>

                {!isTerminal && (
                  <p className="text-xs text-muted-foreground">Polling cada 6 segundos…</p>
                )}

                {isTerminal && status === "Success" && (
                  <Button onClick={downloadTask} disabled={downloading} className="w-full">
                    {downloading ? (
                      <>
                        <Loader2 className="animate-spin" />
                        Descargando…
                      </>
                    ) : (
                      <>
                        <Download />
                        Descargar a storage
                      </>
                    )}
                  </Button>
                )}

                {downloadResp?.ok && downloadResp.localPath && (
                  <Alert variant="success">
                    <CheckCircle2 />
                    <AlertTitle>Guardado</AlertTitle>
                    <AlertDescription className="break-all font-mono text-xs">
                      {downloadResp.localPath}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <FilePickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handlePickerSelect}
        accept="image"
        title="Elegir imagen de inicio"
      />
    </div>
  );
}