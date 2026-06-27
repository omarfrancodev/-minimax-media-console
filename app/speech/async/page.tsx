"use client";

import * as React from "react";
import { useState } from "react";
import { Mic, Volume2, Loader2, AlertCircle, Sparkles, Activity, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { VoicePicker } from "@/components/voices/voice-picker";
import { MINIMAX_MODELS } from "@/lib/minimax/models";

type TaskStatus = "idle" | "creating" | "polling" | "success" | "failed";

interface AsyncTaskResponse {
  ok: boolean;
  taskId?: string;
  status?: string;
  fileId?: number;
  error?: { kind: string; message: string };
}

export default function SpeechAsyncPage() {
  const [text, setText] = useState("");
  const [model, setModel] = useState<string>("speech-2.8-hd");
  const [voiceId, setVoiceId] = useState<string>("English_expressive_narrator");
  const [voicesRefreshKey, setVoicesRefreshKey] = useState(0);
  const [subtitleEnable, setSubtitleEnable] = useState(false);
  const [taskStatus, setTaskStatus] = useState<TaskStatus>("idle");
  const [taskInfo, setTaskInfo] = useState<AsyncTaskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function createTask() {
    if (!text.trim()) return;
    setTaskStatus("creating");
    setError(null);
    setTaskInfo(null);
    try {
      const res = await fetch("/api/minimax/speech/async", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          model,
          voiceId,
          format: "mp3",
          subtitleEnable,
          subtitleType: "sentence",
        }),
      });
      const data: AsyncTaskResponse = await res.json();
      if (!data.ok || !data.taskId) {
        setError(data.error?.message ?? "Error al crear la tarea");
        setTaskStatus("failed");
        return;
      }
      setTaskInfo(data);
      setTaskStatus("polling");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red");
      setTaskStatus("failed");
    }
  }

  // Polling automático mientras la tarea esté activa
  React.useEffect(() => {
    if (taskStatus !== "polling" || !taskInfo?.taskId) return;
    const taskId = taskInfo.taskId;
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch(`/api/minimax/speech/async/${taskId}`, {
          cache: "no-store",
        });
        const data: AsyncTaskResponse = await res.json();
        if (cancelled) return;
        if (data.ok) {
          setTaskInfo((prev) => (prev ? { ...prev, ...data } : prev));
          if (data.status === "Success") setTaskStatus("success");
          else if (data.status === "Failed" || data.status === "failed") {
            setError("La generación falló");
            setTaskStatus("failed");
          }
        }
      } catch {
        /* ignorar errores transitorios */
      }
    }
    void poll();
    const interval = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [taskStatus, taskInfo?.taskId]);

  function reset() {
    setTaskInfo(null);
    setTaskStatus("idle");
    setError(null);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/speech" className="hover:underline">
            Speech
          </a>
          <span>/</span>
          <span className="text-foreground">Async long-form</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Clock className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Async long-form (T2A async)</h1>
          <Badge variant="muted" className="ml-2">
            ≤1M chars
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Síntesis asíncrona para textos largos (hasta 1 millón de caracteres). Devuelve un
          task_id y polling hasta completar. Para textos cortos usa{" "}
          <a href="/speech/sync" className="font-medium text-primary hover:underline">
            síncrono
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="speech" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Texto largo + opciones de subtítulos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="text">Texto completo</Label>
              <Textarea
                id="text"
                rows={10}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Pega aquí el texto largo a sintetizar…"
                disabled={taskStatus === "creating" || taskStatus === "polling"}
              />
              <p className="text-xs text-muted-foreground">
                {text.length.toLocaleString()} / 1.000.000 caracteres
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select
                  id="model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  disabled={taskStatus === "creating" || taskStatus === "polling"}
                >
                  {MINIMAX_MODELS.speech.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="voice">Voz</Label>
                <VoicePicker
                  id="voice"
                  value={voiceId}
                  onChange={setVoiceId}
                  refreshKey={voicesRefreshKey}
                  disabled={taskStatus === "creating" || taskStatus === "polling"}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 p-3">
              <div className="space-y-0.5">
                <Label htmlFor="subtitles" className="text-sm">
                  Subtítulos
                </Label>
                <p className="text-xs text-muted-foreground">
                  Genera archivo de subtítulos con timestamps.
                </p>
              </div>
              <Switch
                id="subtitles"
                checked={subtitleEnable}
                onCheckedChange={setSubtitleEnable}
                disabled={taskStatus === "creating" || taskStatus === "polling"}
              />
            </div>

            <Separator />

            {taskStatus === "polling" || taskStatus === "creating" ? (
              <Button disabled className="w-full" variant="outline">
                <Loader2 className="animate-spin" />
                {taskStatus === "creating" ? "Creando tarea…" : "Procesando…"}
              </Button>
            ) : (
              <Button onClick={createTask} disabled={!text.trim()} className="w-full">
                <Sparkles />
                Iniciar generación
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
            <CardDescription>Estado de la tarea async</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {taskStatus === "idle" && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Clock className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Sin tarea activa</p>
                  <p className="text-xs text-muted-foreground">
                    Pega texto y pulsa &quot;Iniciar generación&quot;.
                  </p>
                </div>
              </div>
            )}

            {(taskStatus === "creating" || taskStatus === "polling") && (
              <div className="space-y-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-12 w-full rounded-md" />
                <p className="text-xs text-muted-foreground">
                  Polling cada 8 segundos. La generación async puede tardar varios minutos.
                </p>
              </div>
            )}

            {taskStatus === "success" && taskInfo?.status === "Success" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    <Sparkles className="mr-1 h-3 w-3" />
                    Completada
                  </Badge>
                  {taskInfo.fileId && (
                    <Badge variant="outline">file_id: {taskInfo.fileId}</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  El archivo se guarda automáticamente en storage (cuando se implementa descarga
                  post-success).
                </p>
                <Button variant="outline" onClick={reset} className="w-full">
                  Nueva generación
                </Button>
              </div>
            )}

            {taskStatus === "failed" && !error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>La generación falló</AlertTitle>
                <AlertDescription>Revisa los logs en /files.</AlertDescription>
              </Alert>
            )}

            {taskInfo?.taskId && (
              <p className="font-mono text-[10px] text-muted-foreground">
                task_id: {taskInfo.taskId}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}