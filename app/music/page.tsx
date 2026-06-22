"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MINIMAX_MODELS } from "@/lib/minimax/models";

interface MusicResponse {
  ok: boolean;
  generationId?: string;
  audio?: {
    localPath: string | null;
    sizeBytes: number | null;
    remoteUrl: string | null;
  };
  error?: { kind: string; message: string };
}

function MusicOutput({ audio }: Readonly<{ audio: NonNullable<MusicResponse["audio"]> }>) {
  if (audio.localPath) {
    return (
      <div className="space-y-3">
        <Badge tone="success">Guardado: {audio.localPath}</Badge>
        <audio
          controls
          className="w-full"
          src={`/api/minimax/files/content?path=${encodeURIComponent(audio.localPath)}`}
        >
          <track kind="captions" />
        </audio>
      </div>
    );
  }
  if (audio.remoteUrl) {
    return <Badge tone="info">URL remota: {audio.remoteUrl}</Badge>;
  }
  return <Badge tone="muted">Sin audio</Badge>;
}

export default function MusicPage() {
  const [prompt, setPrompt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [model, setModel] = useState<string>(MINIMAX_MODELS.music[0]);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<MusicResponse | null>(null);

  async function handleGenerate() {
    if (!prompt.trim()) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/music/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          lyrics: lyrics.trim() || undefined,
          model,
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
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Generación musical</h1>
        <p className="text-sm text-muted-foreground">
          Prompt + lyrics opcionales. Modelo{" "}
          <span className="font-mono">{MINIMAX_MODELS.music[0]}</span>.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Prompt + lyrics opcionales</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Prompt musical</span>
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="indie folk melancólico, acústico, vocal masculina"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Lyrics (opcional)</span>
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm"
                rows={5}
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder="Deja vacío para instrumental"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Modelo</span>
              <select
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {MINIMAX_MODELS.music.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={handleGenerate} disabled={loading || !prompt.trim()}>
              {loading ? "Generando…" : "Generar música"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Audio generado</CardDescription>
          </CardHeader>
          <CardContent>
            {!response && <p className="text-sm text-muted-foreground">Sin resultados aún.</p>}
            {response && !response.ok && (
              <div className="space-y-2">
                <Badge tone="danger">Error</Badge>
                <p className="text-sm">{response.error?.message}</p>
              </div>
            )}
            {response?.ok && response.audio && <MusicOutput audio={response.audio} />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
