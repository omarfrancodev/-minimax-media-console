"use client";

import { useState } from "react";
import { MicIcon, Wand2, Loader2, AlertCircle, Sparkles, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { useVoices, type ClonedVoiceRow } from "@/hooks/use-voices";

interface DesignResponse {
  ok: boolean;
  voiceId?: string;
  previewLocalPath?: string | null;
  error?: { kind: string; message: string };
}

export default function VoiceDesignPage() {
  const { cloned, refresh, isLoading } = useVoices();
  const [prompt, setPrompt] = useState(
    "Voz masculina cálida, española de España, profunda y narrativa, como documentalista",
  );
  const [previewText, setPreviewText] = useState(
    "Hola, esto es una prueba de la voz que acabo de diseñar.",
  );
  const [voiceId, setVoiceId] = useState("");
  const [model, setModel] = useState("speech-02-hd");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<DesignResponse | null>(null);

  async function handleSubmit() {
    if (!prompt.trim() || !previewText.trim()) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/speech/voice/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          previewText,
          voiceId: voiceId.trim() || undefined,
          model,
        }),
      });
      const data: DesignResponse = await res.json();
      setResponse(data);
      if (data.ok) void refresh();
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
          <span className="text-foreground">Voice design</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Wand2 className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Voice design</h1>
          <Badge variant="muted" className="ml-2">
            prompt → voice_id
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Diseña una voz a partir de una descripción (ej. &quot;varonal profunda, 35 años,
          español de España&quot;). La voz dura 7 días como las clonadas. Para ver
          voces existentes, ve a{" "}
          <a href="/speech/clone" className="font-medium text-primary hover:underline">
            voice clone
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="voiceDesign" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Describe tu voz</CardTitle>
            <CardDescription>Prompt descriptivo + texto de preview</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">
                <MicIcon className="mr-1.5 inline h-3.5 w-3.5" />
                Descripción de la voz
              </Label>
              <Textarea
                id="prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Voz masculina cálida, 35 años, español de España, tono narrador"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="preview">Texto de preview</Label>
              <Textarea
                id="preview"
                rows={3}
                value={previewText}
                onChange={(e) => setPreviewText(e.target.value)}
                placeholder="Texto que se sintetizará para confirmar el diseño"
              />
              <p className="text-xs text-muted-foreground">
                Hasta 500 caracteres. Se cobra aparte.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="voice-id">Voice ID custom (opcional)</Label>
                <Input
                  id="voice-id"
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                  placeholder="auto"
                />
                <p className="text-xs text-muted-foreground">
                  Si vacío, el provider genera uno.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                  <option value="speech-02-hd">speech-02-hd</option>
                  <option value="speech-2.8-hd">speech-2.8-hd</option>
                  <option value="speech-2.6-hd">speech-2.6-hd</option>
                  <option value="speech-2.6-turbo">speech-2.6-turbo</option>
                  <option value="speech-02-turbo">speech-02-turbo</option>
                </Select>
              </div>
            </div>

            <Separator />

            <Button
              onClick={handleSubmit}
              disabled={loading || !prompt.trim() || !previewText.trim()}
              className="w-full"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Diseñando…
                </>
              ) : (
                <>
                  <Wand2 />
                  Diseñar voz
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>Audio resultante del diseño</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {response && !response.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{response.error?.message}</AlertDescription>
              </Alert>
            )}

            {!response && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Wand2 className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Describe una voz y obtén su preview.
                </p>
              </div>
            )}

            {response?.ok && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    <Sparkles className="mr-1 h-3 w-3" />
                    Diseñada
                  </Badge>
                  {response.voiceId && (
                    <code className="rounded bg-muted px-2 py-1 font-mono text-xs">
                      {response.voiceId}
                    </code>
                  )}
                </div>
                {response.previewLocalPath && (
                  <div className="rounded-md border border-border bg-muted/40 p-3">
                    <audio
                      controls
                      className="w-full"
                      src={`/api/minimax/files/content?path=${encodeURIComponent(
                        response.previewLocalPath,
                      )}`}
                    >
                      <track kind="captions" />
                    </audio>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  La voz está guardada en tu lista de voces clonadas. Úsala en T2A
                  síncrono o async.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Voces diseñadas recientes */}
      <Card>
        <CardHeader>
          <CardTitle>Voces diseñadas recientemente</CardTitle>
          <CardDescription>Aparecen también en voice clone (mismo almacenamiento)</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : cloned.filter((v: ClonedVoiceRow) => v.kind === "design").length === 0 ? (
            <p className="text-sm text-muted-foreground">Ninguna voz diseñada aún.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {cloned
                .filter((v: ClonedVoiceRow) => v.kind === "design")
                .map((v: ClonedVoiceRow) => (
                  <li
                    key={v.id}
                    className="flex items-center justify-between rounded-md border border-border bg-card p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono">{v.voiceId}</p>
                      <p className="text-xs text-muted-foreground">{v.model}</p>
                    </div>
                    {v.previewLocalPath && (
                      <audio
                        controls
                        className="h-8 max-w-[160px]"
                        src={`/api/minimax/files/content?path=${encodeURIComponent(
                          v.previewLocalPath,
                        )}`}
                      >
                        <track kind="captions" />
                      </audio>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}