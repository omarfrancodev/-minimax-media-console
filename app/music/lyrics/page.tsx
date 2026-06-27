"use client";

import { useState } from "react";
import { Mic2, Sparkles, Loader2, AlertCircle, Copy, Check } from "lucide-react";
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

interface LyricsResponse {
  ok: boolean;
  data?: { lyrics: string };
  error?: { kind: string; message: string };
}

export default function MusicLyricsPage() {
  const [prompt, setPrompt] = useState(
    "Canción indie folk sobre la nostalgia del primer amor de verano en la playa",
  );
  const [model, setModel] = useState("MiniMax-M3");
  const [loading, setLoading] = useState(false);
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleGenerate() {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setLyrics(null);
    try {
      const res = await fetch("/api/minimax/music/lyrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, model }),
      });
      const data: LyricsResponse = await res.json();
      if (!data.ok) {
        setError(data.error?.message ?? "Error al generar lyrics");
        return;
      }
      setLyrics(data.data?.lyrics ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red");
    } finally {
      setLoading(false);
    }
  }

  async function copyToClipboard() {
    if (!lyrics) return;
    try {
      await navigator.clipboard.writeText(lyrics);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* fallback silencioso */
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
          <span className="text-foreground">Lyrics generation</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Mic2 className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Lyrics generation</h1>
          <Badge variant="muted" className="ml-2">
            prompt → lyrics
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Genera lyrics desde una idea. Pega el resultado en{" "}
          <a href="/music/generate" className="font-medium text-primary hover:underline">
            text-to-music
          </a>{" "}
          o{" "}
          <a href="/music/cover" className="font-medium text-primary hover:underline">
            music cover
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="music" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Idea</CardTitle>
            <CardDescription>Describe el tema o emoción</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">Tema</Label>
              <Textarea
                id="prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Sobre qué quieres que trate la canción"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="model">Modelo</Label>
              <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="MiniMax-M3">MiniMax-M3 (recomendado)</option>
                <option value="MiniMax-M2.7">MiniMax-M2.7</option>
                <option value="MiniMax-M2.7-highspeed">MiniMax-M2.7-highspeed</option>
              </Select>
            </div>

            <Separator />

            <Button onClick={handleGenerate} disabled={loading || !prompt.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Generando…
                </>
              ) : (
                <>
                  <Sparkles />
                  Generar lyrics
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Lyrics</CardTitle>
              {lyrics && (
                <Button variant="ghost" size="sm" onClick={copyToClipboard}>
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              )}
            </div>
            <CardDescription>Listos para pegar en una generación de música</CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {loading && (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
            )}

            {!loading && !lyrics && !error && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Mic2 className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Describe una idea y obtén lyrics listos.
                </p>
              </div>
            )}

            {lyrics && (
              <pre className="whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-4 font-mono text-sm">
                {lyrics}
              </pre>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}