"use client";

import { useState } from "react";
import { Video, Loader2, AlertCircle, Download, Activity, Gauge, Sparkles, Rocket, CheckCircle2 } from "lucide-react";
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
import { useVideoTask } from "@/hooks/use-video-task";
import { MINIMAX_MODELS, VIDEO_DURATIONS, VIDEO_RESOLUTIONS } from "@/lib/minimax/models";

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

export default function T2VPage() {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<string>(MINIMAX_MODELS.video[0]);
  const [duration, setDuration] = useState<6 | 10>(6);
  const [resolution, setResolution] = useState<"768P" | "1080P">("768P");
  const [submitting, setSubmitting] = useState(false);
  const [createResp, setCreateResp] = useState<CreateResponse | null>(null);
  const [downloadResp, setDownloadResp] = useState<DownloadResponse | null>(null);
  const [downloading, setDownloading] = useState(false);

  const taskId = createResp?.taskId ?? null;
  const { status, fileId, isTerminal } = useVideoTask(taskId, { refreshInterval: 6000 });

  async function createTask() {
    if (!prompt.trim()) return;
    setSubmitting(true);
    setCreateResp(null);
    setDownloadResp(null);
    try {
      const res = await fetch("/api/minimax/video/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          model,
          duration,
          resolution,
          sourceKind: "text",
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

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/video" className="hover:underline">
            Video
          </a>
          <span>/</span>
          <span className="text-foreground">Text-to-video</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Video className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Text-to-video</h1>
          <Badge variant="muted" className="ml-2">
            T2V
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Genera un video desde un prompt de texto. Para videos desde una imagen, usa{" "}
          <a href="/video/i2v" className="font-medium text-primary hover:underline">
            image-to-video
          </a>
          . Recuerda que necesitas un{" "}
          <a href="/video/probe" className="font-medium text-primary hover:underline">
            probe exitoso
          </a>{" "}
          antes.
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="video" />
      <VideoProbeBanner />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Prompt + parámetros</CardTitle>
            <CardDescription>Describe el video que quieres</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">Prompt</Label>
              <Textarea
                id="prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Un astronauta caminando por un bosque rojo, cámara lenta, 24fps cinematográfico"
              />
              <p className="text-xs text-muted-foreground">
                Soporta comandos de cámara: [Truck left], [Push in], [Static shot], etc.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                  {MINIMAX_MODELS.video
                    .filter((m) => !m.startsWith("I2V-") && !m.startsWith("T2V-"))
                    .map((m) => (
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

            <Button onClick={createTask} disabled={submitting || !prompt.trim()} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Creando…
                </>
              ) : (
                <>
                  <Rocket />
                  Generar video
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
                  <Sparkles className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Escribe un prompt y genera tu primer video.
                </p>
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
                  <p className="text-xs text-muted-foreground">
                    Polling cada 6 segundos. La generación de video puede tardar 1-5 minutos.
                  </p>
                )}

                {isTerminal && status === "Success" && (
                  <Button
                    onClick={downloadTask}
                    disabled={downloading}
                    className="w-full"
                  >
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
    </div>
  );
}