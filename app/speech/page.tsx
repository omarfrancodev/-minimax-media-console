"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Mic,
  Volume2,
  Loader2,
  AlertCircle,
  FileAudio,
  Sparkles,
  Activity,
} from "lucide-react";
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

const DEFAULT_VOICES = [
  "English_expressive_narrator",
  "English_radiant_girl",
  "English_gentleman",
  "Spanish_serene_woman",
  "Spanish_narrator_male",
];

export default function SpeechPage() {
  const [text, setText] = useState("");
  const [model, setModel] = useState<string>(MINIMAX_MODELS.speech[0]);
  const [voiceId, setVoiceId] = useState(DEFAULT_VOICES[0]);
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
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Mic className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Speech / TTS</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Síntesis de voz corta. Audio se guarda en{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">./storage/audio</code>.
        </p>
      </header>

      <Separator />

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
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Texto a sintetizar…"
              />
              <p className="text-xs text-muted-foreground">{text.length} caracteres</p>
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
                <Label htmlFor="voice">Voz</Label>
                <Select id="voice" value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
                  {DEFAULT_VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
              <div className="space-y-2">
                <Label htmlFor="speed">
                  <Activity className="mr-1.5 inline h-3.5 w-3.5" />
                  Velocidad
                </Label>
                <Input
                  id="speed"
                  type="number"
                  step="0.1"
                  min={0.5}
                  max={2}
                  value={speed}
                  onChange={(e) =>
                    setSpeed(Math.max(0.5, Math.min(2, Number(e.target.value) || 1)))
                  }
                />
              </div>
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
            <CardDescription>Audio + metadatos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!response && !loading && (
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

            {loading && (
              <div className="space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-12 w-full rounded-md" />
              </div>
            )}

            {!loading && response && !response.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error en TTS</AlertTitle>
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
                  <Badge variant="muted">{response.audio.characters ?? "—"} caracteres</Badge>
                </div>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  {response.audio.localPath}
                </p>
                <div className="rounded-md border border-border bg-muted/40 p-3">
                  <audio
                    controls
                    className="w-full"
                    src={`/api/minimax/files/content?path=${encodeURIComponent(response.audio.localPath)}`}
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
