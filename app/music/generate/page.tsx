"use client";

import { useState } from "react";
import { Music, Disc3, Loader2, AlertCircle, FileMusic, Sparkles, Mic2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { useMusicFormStore } from "@/stores/use-music-form-store";

interface MusicResponse {
  ok: boolean;
  generationId?: string;
  audio?: { localPath: string | null; sizeBytes: number | null; remoteUrl: string | null };
  error?: { kind: string; message: string };
}

export default function MusicGeneratePage() {
  const form = useMusicFormStore();
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<MusicResponse | null>(null);

  async function handleGenerate() {
    if (!form.prompt.trim() || form.isInstrumental === false ? !form.lyrics.trim() : false) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/music/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: form.prompt,
          lyrics: form.lyrics.trim() || undefined,
          model: form.model,
          isInstrumental: form.isInstrumental,
          lyricsOptimizer: form.lyricsOptimizer,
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
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/music" className="hover:underline">
            Música
          </a>
          <span>/</span>
          <span className="text-foreground">Text-to-music</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Music className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Text-to-music</h1>
          <Badge variant="muted" className="ml-2">
            music-2.6
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Genera música a partir de un prompt + lyrics opcionales. Para cover desde un
          audio de referencia, ve a{" "}
          <a href="/music/cover" className="font-medium text-primary hover:underline">
            music cover
          </a>
          . Para generar lyrics automáticamente, ve a{" "}
          <a href="/music/lyrics" className="font-medium text-primary hover:underline">
            lyrics
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="music" />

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
                value={form.prompt}
                onChange={(e) => form.setPrompt(e.target.value)}
                placeholder="indie folk melancólico, acústico, vocal masculina"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="lyrics">
                <Mic2 className="mr-1.5 inline h-3.5 w-3.5" />
                Lyrics
              </Label>
              <Textarea
                id="lyrics"
                rows={5}
                value={form.lyrics}
                onChange={(e) => form.setLyrics(e.target.value)}
                placeholder="Deja vacío para instrumental"
                disabled={form.isInstrumental}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select
                  id="model"
                  value={form.model}
                  onChange={(e) => form.setModel(e.target.value as typeof form.model)}
                >
                  <option value="music-2.6">music-2.6 (recomendado)</option>
                  <option value="music-2.6-free">music-2.6-free</option>
                </Select>
              </div>
              <div className="flex items-end">
                <div className="flex w-full items-center justify-between rounded-md border border-border p-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="instrumental" className="text-sm">
                      Instrumental
                    </Label>
                  </div>
                  <Switch
                    id="instrumental"
                    checked={form.isInstrumental}
                    onCheckedChange={form.setIsInstrumental}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="lyrics-opt" className="text-sm">
                  Lyrics optimizer
                </Label>
                <p className="text-xs text-muted-foreground">
                  Auto-genera lyrics desde el prompt si está vacío.
                </p>
              </div>
              <Switch
                id="lyrics-opt"
                checked={form.lyricsOptimizer}
                onCheckedChange={form.setLyricsOptimizer}
              />
            </div>

            <Separator />

            <Button
              onClick={handleGenerate}
              disabled={loading || !form.prompt.trim()}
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
          <CardContent>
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
                <p className="text-sm text-muted-foreground">Escribe un prompt musical.</p>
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
                <div className="flex items-center gap-2">
                  <Badge variant="success">
                    <Sparkles className="mr-1 h-3 w-3" />
                    Generada
                  </Badge>
                  {response.audio.sizeBytes && (
                    <Badge variant="outline">
                      {Math.round(response.audio.sizeBytes / 1024)} KB
                    </Badge>
                  )}
                </div>
                {response.audio.localPath ? (
                  <div className="rounded-md border border-border bg-muted/40 p-3">
                    <audio
                      controls
                      className="w-full"
                      src={`/api/minimax/files/content?path=${encodeURIComponent(response.audio.localPath)}`}
                    >
                      <track kind="captions" />
                    </audio>
                  </div>
                ) : response.audio.remoteUrl ? (
                  <div className="rounded-md border border-border bg-muted/40 p-3">
                    <audio controls className="w-full" src={response.audio.remoteUrl}>
                      <track kind="captions" />
                    </audio>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Sin audio devuelto.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}