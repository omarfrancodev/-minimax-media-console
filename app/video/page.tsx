"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

function statusTone(status: string | undefined): "success" | "danger" | "info" {
  if (status === "completed" || status === "success") return "success";
  if (status === "failed" || status === "error") return "danger";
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
        const res = await fetch(`/api/minimax/video/tasks/${taskId}`, {
          cache: "no-store",
        });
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
  const canCreate = videoEnabled && (!caps?.features?.video || caps?.features?.video?.enabled !== "probe_required" || lastVideoProbe?.status === "available");

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Video</h1>
        <p className="text-sm text-muted-foreground">
          Estado actual:{" "}
          <Badge tone={videoEnabled ? "success" : "warning"}>
            {videoEnabled ? "Habilitado" : "Requiere probe"}
          </Badge>
          {lastVideoProbe && (
            <span className="ml-2 text-xs text-muted-foreground">
              Último probe: {lastVideoProbe.status} ({lastVideoProbe.model})
            </span>
          )}
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Probe de capacidad</CardTitle>
          <CardDescription>
            Consume cuota real. Úsalo solo para validar acceso. Requiere confirmación.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs">
              <span className="mb-1 block text-muted-foreground">Modelo</span>
              <select
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {MINIMAX_MODELS.video.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block text-muted-foreground">Duración</span>
              <select
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) as 6 | 10)}
              >
                {VIDEO_DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}s
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block text-muted-foreground">Resolución</span>
              <select
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={resolution}
                onChange={(e) => setResolution(e.target.value as "768P" | "1080P")}
              >
                {VIDEO_RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={runProbe} disabled={probeLoading}>
              {probeLoading ? "Probando…" : "Ejecutar probe (consume cuota)"}
            </Button>
            {probeResp?.ok && <Badge tone="success">Probe OK · task {probeResp.probeTaskId}</Badge>}
            {probeResp && !probeResp.ok && <Badge tone="danger">Error probe</Badge>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Crear tarea</CardTitle>
          <CardDescription>Solo disponible si el probe fue exitoso.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="block text-xs">
            <span className="mb-1 block text-muted-foreground">Prompt</span>
            <textarea
              className="w-full rounded-md border border-border bg-background p-2 text-sm"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={!canCreate}
              placeholder="Un astronauta caminando por un bosque rojo, cámara lenta"
            />
          </label>
          <Button onClick={createTask} disabled={taskLoading || !canCreate || !prompt.trim()}>
            {taskLoading ? "Creando…" : "Crear tarea de video"}
          </Button>

          {taskInfo?.taskId && (
            <div className="rounded-md border border-border p-3 text-sm">
              <p>
                <span className="font-mono text-xs text-muted-foreground">task:</span>{" "}
                {taskInfo.taskId}
              </p>
              {taskStatus && (
                <p>
                  <span className="font-mono text-xs text-muted-foreground">status:</span>{" "}
                  <Badge tone={statusTone(taskStatus.status)}>
                    {taskStatus.status ?? "—"}
                  </Badge>
                </p>
              )}
              {taskStatus?.fileId && (
                <p className="mt-1 text-xs text-muted-foreground">file_id: {taskStatus.fileId}</p>
              )}
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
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
                Descargar a storage
              </Button>
              {downloadResp?.ok && (
                <p className="mt-2 text-xs text-emerald-700">
                  Guardado: {downloadResp.localPath}
                </p>
              )}
              {downloadResp && !downloadResp.ok && (
                <p className="mt-2 text-xs text-red-700">{downloadResp.error?.message}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
