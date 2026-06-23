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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Music,
  Disc3,
  Loader2,
  AlertCircle,
  Sparkles,
  FileMusic,
  Mic2,
} from "lucide-react";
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
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">
            <Sparkles className="mr-1 h-3 w-3" />
            Guardado
          </Badge>
          <span className="break-all font-mono text-xs text-muted-foreground">
            {audio.localPath}
          </span>
        </div>
        <div className="rounded-md border border-border bg-muted/40 p-3">
          <audio
            controls
            className="w-full"
            src={`/api/minimax/files/content?path=${encodeURIComponent(audio.localPath)}`}
          >
            <track kind="captions" />
          </audio>
        </div>
      </div>
    );
  }
  if (audio.remoteUrl) {
    return (
      <Alert variant="info">
        <FileMusic />
        <AlertTitle>Audio remoto</AlertTitle>
        <AlertDescription className="break-all font-mono text-xs">
          {audio.remoteUrl}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-8 text-center">
      <div className="rounded-full bg-muted p-3">
        <Music className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground">Sin audio devuelto</p>
    </div>
  );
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
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Music className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Generación musical</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Prompt + lyrics opcionales. Modelo{" "}
          <span className="font-mono text-xs">{MINIMAX_MODELS.music[0]}</span>.
        </p>
      </header>

      <Separator />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Prompt + lyrics opcionales</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">
                <Disc3 className="mr-1.5 inline h-3.5 w-3.5" />
                Prompt musical
              </Label>
              <Textarea
                id="prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="indie folk melancólico, acústico, vocal masculina"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="lyrics">
                <Mic2 className="mr-1.5 inline h-3.5 w-3.5" />
                Lyrics
                <span className="ml-1 text-xs font-normal text-muted-foreground">(opcional)</span>
              </Label>
              <Textarea
                id="lyrics"
                rows={5}
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder="Deja vacío para instrumental"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="model">Modelo</Label>
              <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                {MINIMAX_MODELS.music.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>

            <Separator />

            <Button
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className="w-full"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Generando…
                </>
              ) : (
                <>
                  <Sparkles />
                  Generar música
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
                  <Music className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Sin música generada</p>
                  <p className="text-xs text-muted-foreground">
                    Define el estilo musical y genera tu primera pista.
                  </p>
                </div>
              </div>
            )}

            {!loading && response && !response.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error en la generación</AlertTitle>
                <AlertDescription>{response.error?.message}</AlertDescription>
              </Alert>
            )}

            {!loading && response?.ok && response.audio && <MusicOutput audio={response.audio} />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
