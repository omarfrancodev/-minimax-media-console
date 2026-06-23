"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Video,
  Loader2,
  AlertCircle,
  Activity,
  Gauge,
  Radar,
  Rocket,
  CheckCircle2,
  Download,
  FileVideo,
} from "lucide-react";
import { MINIMAX_MODELS, VIDEO_DURATIONS, VIDEO_RESOLUTIONS } from "@/lib/minimax/models";

interface CapabilitiesResponse {
  ok: boolean;
  data?: {
    features: Record<string, { enabled: string }>;
    probes: Array<{ feature: string; status: string; model?: string; checkedAt?: string }>;
  };
  error?: { kind: string; message: string };
}

interface ProbeResponse {
  ok: boolean;
  probeTaskId?: string;
  error?: { kind: string; message: string };
}

interface CreateTaskResponse {
  ok: boolean;
  generationId?: string;
  taskId?: string;
  error?: { kind: string; message: string };
}

interface TaskStatusResponse {
  ok: boolean;
  taskId?: string;
  status?: string;
  fileId?: string;
  error?: { kind: string; message: string };
}

interface DownloadResponse {
  ok: boolean;
  localPath?: string;
  error?: { kind: string; message: string };
}

function statusTone(status: string | undefined): "success" | "destructive" | "info" {
  if (status === "completed" || status === "success") return "success";
  if (status === "failed" || status === "error") return "destructive";
  return "info";
}

export default function VideoPage() {
  const [caps, setCaps] = useState<CapabilitiesResponse["data"] | null>(null);
  const [model, setModel] = useState<string>(MINIMAX_MODELS.video[0]);
  const [duration, setDuration] = useState<6 | 10>(6);
  const [resolution, setResolution] = useState<"768P" | "1080P">("768P");
  const [prompt, setPrompt] = useState("");
  const [probeLoading, setProbeLoading] = useState(false);
  const [probeResp, setProbeResp] = useState<ProbeResponse | null>(null);
  const [taskLoading, setTaskLoading] = useState(false);
  const [taskInfo, setTaskInfo] = useState<{ taskId: string; generationId?: string } | null>(null);
  const [taskStatus, setTaskStatus] = useState<TaskStatusResponse | null>(null);
  const [downloadResp, setDownloadResp] = useState<DownloadResponse | null>(null);

  async function loadCaps() {
    const res = await fetch("/api/minimax/capabilities", { cache: "no-store" });
    const data: CapabilitiesResponse = await res.json();
    if (data.ok) setCaps(data.data ?? null);
  }

  async function runProbe() {
    setProbeLoading(true);
    setProbeResp(null);
    setTaskInfo(null);
    setTaskStatus(null);
    setDownloadResp(null);
    try {
      const res = await fetch("/api/minimax/video/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          duration,
          resolution,
          confirmConsumption: true,
        }),
      });
      const data: ProbeResponse = await res.json();
      setProbeResp(data);
      await loadCaps();
    } finally {
      setProbeLoading(false);
    }
  }

  async function createTask() {
    if (!prompt.trim()) return;
    setTaskLoading(true);
    setTaskInfo(null);
    setTaskStatus(null);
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
          confirmConsumption: true,
        }),
      });
      const data: CreateTaskResponse = await res.json();
      if (data.ok && data.taskId) {
        setTaskInfo({ taskId: data.taskId, generationId: data.generationId });
      } else {
        setTaskInfo({ taskId: "" });
      }
      setProbeResp({ ok: data.ok, error: data.error });
    } finally {
      setTaskLoading(false);
    }
  }

  const taskId = taskInfo?.taskId ?? null;

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch(`/api/minimax/video/tasks/${taskId}`, { cache: "no-store" });
        const data: TaskStatusResponse = await res.json();
        if (!cancelled) setTaskStatus(data);
      } catch {
        // ignorar errores transitorios de polling
      }
    }
    void poll();
    const interval = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [taskId]);

  async function downloadTask() {
    if (!taskInfo?.taskId) return;
    const res = await fetch(`/api/minimax/video/tasks/${taskInfo.taskId}/download`, {
      method: "POST",
    });
    const data: DownloadResponse = await res.json();
    setDownloadResp(data);
  }

  const videoEnabled = caps?.features?.video?.enabled === "true";
  const lastVideoProbe = caps?.probes?.find((p) => p.feature === "video");
  const canCreate =
    videoEnabled &&
    (!caps?.features?.video ||
      caps?.features?.video?.enabled !== "probe_required" ||
      lastVideoProbe?.status === "available");

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Video className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Video</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Estado actual:</span>
          <Badge variant={videoEnabled ? "success" : "warning"}>
            {videoEnabled ? "Habilitado" : "Requiere probe"}
          </Badge>
          {lastVideoProbe && (
            <span className="text-xs">
              · Último probe: {lastVideoProbe.status} ({lastVideoProbe.model})
            </span>
          )}
        </div>
      </header>

      <Separator />

      <Tabs defaultValue="probe" className="space-y-4">
        <TabsList>
          <TabsTrigger value="probe">
            <Radar className="mr-1.5 h-3.5 w-3.5" />
            Probe de capacidad
          </TabsTrigger>
          <TabsTrigger value="task">
            <Rocket className="mr-1.5 h-3.5 w-3.5" />
            Crear tarea
          </TabsTrigger>
        </TabsList>

        <TabsContent value="probe">
          <Card>
            <CardHeader>
              <CardTitle>Probe de capacidad</CardTitle>
              <CardDescription>
                Consume cuota real. Úsalo solo para validar acceso. Requiere confirmación.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="probe-model">
                    <Activity className="mr-1.5 inline h-3.5 w-3.5" />
                    Modelo
                  </Label>
                  <Select id="probe-model" value={model} onChange={(e) => setModel(e.target.value)}>
                    {MINIMAX_MODELS.video.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="probe-duration">Duración</Label>
                  <Select
                    id="probe-duration"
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
                  <Label htmlFor="probe-resolution">
                    <Gauge className="mr-1.5 inline h-3.5 w-3.5" />
                    Resolución
                  </Label>
                  <Select
                    id="probe-resolution"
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

              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={runProbe} disabled={probeLoading}>
                  {probeLoading ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Probando…
                    </>
                  ) : (
                    <>
                      <Radar />
                      Ejecutar probe
                    </>
                  )}
                </Button>
                {probeResp?.ok && (
                  <Badge variant="success">
                    <CheckCircle2 className="mr-1 h-3 w-3" /> Probe OK · task{" "}
                    {probeResp.probeTaskId}
                  </Badge>
                )}
                {probeResp && !probeResp.ok && (
                  <Badge variant="destructive">Error probe</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="task">
          <Card>
            <CardHeader>
              <CardTitle>Crear tarea de video</CardTitle>
              <CardDescription>
                Solo disponible si el probe fue exitoso y la feature está habilitada.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canCreate && (
                <Alert variant="warning">
                  <AlertCircle />
                  <AlertTitle>Probe requerido</AlertTitle>
                  <AlertDescription>
                    Ejecuta primero un probe de capacidad para habilitar la creación de tareas.
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="prompt">Prompt</Label>
                <Textarea
                  id="prompt"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  disabled={!canCreate}
                  placeholder="Un astronauta caminando por un bosque rojo, cámara lenta"
                />
              </div>

              <Button
                onClick={createTask}
                disabled={taskLoading || !canCreate || !prompt.trim()}
                className="w-full"
              >
                {taskLoading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Creando…
                  </>
                ) : (
                  <>
                    <Rocket />
                    Crear tarea de video
                  </>
                )}
              </Button>

              {taskInfo?.taskId && (
                <div className="rounded-md border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">task:</span>
                    <code className="break-all text-xs">{taskInfo.taskId}</code>
                  </div>
                  {taskStatus && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">status:</span>
                      <Badge variant={statusTone(taskStatus.status)}>
                        {taskStatus.status ?? "—"}
                      </Badge>
                    </div>
                  )}
                  {taskStatus?.fileId && (
                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      file_id: {taskStatus.fileId}
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    onClick={downloadTask}
                    disabled={
                      !taskStatus?.fileId ||
                      taskStatus.status === "failed" ||
                      taskStatus.status === "running" ||
                      taskStatus.status === "pending" ||
                      taskStatus.status === "processing" ||
                      taskStatus.status === "queued"
                    }
                  >
                    <Download />
                    Descargar a storage
                  </Button>
                  {downloadResp?.ok && (
                    <Alert variant="success" className="mt-3">
                      <FileVideo />
                      <AlertTitle>Guardado en storage</AlertTitle>
                      <AlertDescription className="break-all font-mono text-xs">
                        {downloadResp.localPath}
                      </AlertDescription>
                    </Alert>
                  )}
                  {downloadResp && !downloadResp.ok && (
                    <Alert variant="destructive" className="mt-3">
                      <AlertCircle />
                      <AlertTitle>Error al descargar</AlertTitle>
                      <AlertDescription>{downloadResp.error?.message}</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
