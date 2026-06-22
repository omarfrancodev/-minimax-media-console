"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Speech / TTS</h1>
        <p className="text-sm text-muted-foreground">
          Síntesis de voz corta. Audio se guarda en{" "}
          <code className="font-mono">./storage/audio</code>.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Texto + voz + parámetros</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Texto</span>
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm"
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Texto a sintetizar…"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Modelo</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {MINIMAX_MODELS.speech.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Voz</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                >
                  {DEFAULT_VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Formato</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as typeof format)}
                >
                  <option value="mp3">mp3</option>
                  <option value="wav">wav</option>
                  <option value="pcm">pcm</option>
                  <option value="flac">flac</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Speed (0.5–2)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0.5}
                  max={2}
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={speed}
                  onChange={(e) =>
                    setSpeed(Math.max(0.5, Math.min(2, Number(e.target.value) || 1)))
                  }
                />
              </label>
            </div>
            <Button onClick={handleGenerate} disabled={loading || !text.trim()}>
              {loading ? "Generando…" : "Generar audio"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Audio + metadatos</CardDescription>
          </CardHeader>
          <CardContent>
            {!response && <p className="text-sm text-muted-foreground">Sin resultados aún.</p>}
            {response && !response.ok && (
              <div className="space-y-2">
                <Badge tone="danger">Error</Badge>
                <p className="text-sm">{response.error?.message}</p>
              </div>
            )}
            {response?.ok && response.audio && (
              <div className="space-y-3">
                <Badge tone="success">
                  {response.audio.format.toUpperCase()} ·{" "}
                  {Math.round(response.audio.sizeBytes / 1024)} KB
                </Badge>
                <p className="text-xs text-muted-foreground">
                  Caracteres: {response.audio.characters ?? "—"}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  {response.audio.localPath}
                </p>
                <audio
                  controls
                  className="w-full"
                  src={`/api/minimax/files/content?path=${encodeURIComponent(response.audio.localPath)}`}
                >
                  <track kind="captions" />
                </audio>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
