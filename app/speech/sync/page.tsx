"use client";

import { useState } from "react";
import { Mic, Volume2, Loader2, AlertCircle, FileAudio, Sparkles, Activity } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { VoicePicker } from "@/components/voices/voice-picker";
import { MINIMAX_MODELS } from "@/lib/minimax/models";

interface SpeechResponse {
  ok: boolean;
  generationId?: string;
  audio?: {
    localPath: string;
    sizeBytes: number;
    format: string;
    characters?: number;
  };
  error?: { kind: string; message: string };
}

export default function SpeechSyncPage() {
  const [text, setText] = useState("");
  const [model, setModel] = useState<string>(MINIMAX_MODELS.speech[0]);
  const [voiceId, setVoiceId] = useState<string>("English_expressive_narrator");
  const [voicesRefreshKey, setVoicesRefreshKey] = useState(0);
  const [format, setFormat] = useState<"mp3" | "wav" | "pcm" | "flac">("mp3");
  const [speed, setSpeed] = useState(1);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<SpeechResponse | null>(null);

  async function handleGenerate() {
    if (!text.trim()) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/speech/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          model,
          voiceId,
          format,
          speed,
          volume: 1,
          pitch: 0,
        }),
      });
      const data: SpeechResponse = await res.json();
      setResponse(data);
    } catch (e) {
      setResponse({
        ok: false,
        error: { kind: "provider_error", message: e instanceof Error ? e.message : "Error" },
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/speech" className="hover:underline">
            Speech
          </a>
          <span>/</span>
          <span className="text-foreground">Síncrono</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Mic className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Síncrono (T2A v2)</h1>
          <Badge variant="muted" className="ml-2">
            ≤10k chars
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Síntesis de voz rápida para textos cortos (hasta 10.000 caracteres). Para textos
          largos usa{" "}
          <a href="/speech/async" className="font-medium text-primary hover:underline">
            async long-form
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
            <CardDescription>Texto + voz + parámetros</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="text">
                <FileAudio className="mr-1.5 inline h-3.5 w-3.5" />
                Texto a sintetizar
              </Label>
              <Textarea
                id="text"
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Texto a convertir a voz…"
              />
              <p className="text-xs text-muted-foreground">
                {text.length} / 10.000 caracteres
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                  {MINIMAX_MODELS.speech.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="format">Formato</Label>
                <Select
                  id="format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as typeof format)}
                >
                  <option value="mp3">mp3</option>
                  <option value="wav">wav</option>
                  <option value="pcm">pcm</option>
                  <option value="flac">flac</option>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="voice">Voz</Label>
              <VoicePicker
                id="voice"
                value={voiceId}
                onChange={setVoiceId}
                refreshKey={voicesRefreshKey}
              />
              <p className="text-xs text-muted-foreground">
                ¿Necesitas una voz propia? Ve a{" "}
                <a href="/speech/clone" className="text-primary hover:underline">
                  Voice clone
                </a>{" "}
                o{" "}
                <a href="/speech/design" className="text-primary hover:underline">
                  Voice design
                </a>
                .
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="speed">
                <Activity className="mr-1.5 inline h-3.5 w-3.5" />
                Velocidad: <span className="font-mono">{speed.toFixed(1)}x</span>
              </Label>
              <Input
                id="speed"
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              />
            </div>

            <Separator />

            <Button onClick={handleGenerate} disabled={loading || !text.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Generando…
                </>
              ) : (
                <>
                  <Volume2 />
                  Generar audio
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Audio generado</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading && (
              <div className="space-y-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-12 w-full rounded-md" />
              </div>
            )}

            {!loading && !response && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Mic className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Sin audio generado</p>
                  <p className="text-xs text-muted-foreground">
                    Escribe texto y genera tu primer audio.
                  </p>
                </div>
              </div>
            )}

            {!loading && response && !response.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{response.error?.message}</AlertDescription>
              </Alert>
            )}

            {!loading && response?.ok && response.audio && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    <Sparkles className="mr-1 h-3 w-3" />
                    {response.audio.format.toUpperCase()}
                  </Badge>
                  <Badge variant="outline">
                    {Math.round(response.audio.sizeBytes / 1024)} KB
                  </Badge>
                  {response.audio.characters !== undefined && (
                    <Badge variant="muted">{response.audio.characters} caracteres</Badge>
                  )}
                </div>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  {response.audio.localPath}
                </p>
                <div className="rounded-md border border-border bg-muted/40 p-3">
                  <audio
                    controls
                    className="w-full"
                    src={`/api/minimax/files/content?path=${encodeURIComponent(
                      response.audio.localPath,
                    )}`}
                  >
                    <track kind="captions" />
                  </audio>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}