"use client";

import { useMemo, useState } from "react";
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
import {
  Image as ImageIcon,
  Sparkles,
  Wand2,
  Loader2,
  Download,
  AlertCircle,
  FileJson,
} from "lucide-react";
import { IMAGE_ASPECT_RATIOS, MINIMAX_MODELS } from "@/lib/minimax/models";
import { IMAGE_PROMPT_MAX_CHARS } from "@/lib/minimax/image";
import { extractRefinedPrompt } from "@/lib/prompts/extract-refined";

interface GenerateResponse {
  ok: boolean;
  generationId?: string;
  storedPath?: string | null;
  storedSize?: number | null;
  outputs?: Array<{ url: string | null; localPath: string | null }>;
  error?: { kind: string; message: string };
}

export default function ImagePage() {
  const [prompt, setPrompt] = useState("");
  const [refined, setRefined] = useState("");
  const [model, setModel] = useState<string>(MINIMAX_MODELS.image[0]);
  const [aspect, setAspect] = useState<string>("1:1");
  const [n, setN] = useState(1);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GenerateResponse | null>(null);

  const refinedExtracted = useMemo(() => extractRefinedPrompt(refined), [refined]);

  async function handleGenerate() {
    const finalPrompt = refined.trim() || prompt.trim();
    if (!finalPrompt) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          refinedPrompt: refined.trim() ? refined : undefined,
          model,
          aspectRatio: aspect,
          n,
          responseFormat: "url",
          usePromptOptimizer: true,
        }),
      });
      const data: GenerateResponse = await res.json();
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
          <ImageIcon className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Generación de imágenes</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Modelo <span className="font-mono text-xs">{MINIMAX_MODELS.image[0]}</span> con prompt
          refinado opcional.
        </p>
      </header>

      <Separator />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Prompt + parámetros de generación</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">
                <Wand2 className="mr-1.5 inline h-3.5 w-3.5" />
                Prompt
              </Label>
              <Textarea
                id="prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Una ciudad futurista al atardecer…"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="refined">
                <Sparkles className="mr-1.5 inline h-3.5 w-3.5" />
                Prompt refinado
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  (opcional, sobrescribe al prompt crudo)
                </span>
              </Label>
              <Textarea
                id="refined"
                rows={3}
                value={refined}
                onChange={(e) => setRefined(e.target.value)}
                placeholder="Pega aquí el JSON del refiner…"
              />
              {refined.trim() && (
                <RefinedPreview
                  wasStructured={refinedExtracted.wasStructured}
                  optimizedPrompt={refinedExtracted.optimizedPrompt}
                  negativePrompt={refinedExtracted.negativePrompt}
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                  {MINIMAX_MODELS.image.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aspect">Aspect ratio</Label>
                <Select id="aspect" value={aspect} onChange={(e) => setAspect(e.target.value)}>
                  {IMAGE_ASPECT_RATIOS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="n">N</Label>
                <Input
                  id="n"
                  type="number"
                  min={1}
                  max={4}
                  value={n}
                  onChange={(e) => setN(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                />
              </div>
            </div>

            <Separator />

            <Button
              onClick={handleGenerate}
              disabled={loading || (!prompt.trim() && !refined.trim())}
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
                  Generar imagen
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Resultado e historial local</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="space-y-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="aspect-square w-full rounded-md" />
              </div>
            )}

            {!loading && !response && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <ImageIcon className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Sin resultados aún</p>
                  <p className="text-xs text-muted-foreground">
                    Escribe un prompt y genera tu primera imagen.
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

            {!loading && response?.ok && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    <Sparkles className="mr-1 h-3 w-3" /> Generada
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {response.storedPath ?? "sin storage"}
                  </span>
                  {Boolean(response.storedSize) && (
                    <Badge variant="outline">
                      {Math.round((response.storedSize ?? 0) / 1024)} KB
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {response.outputs?.map((o, idx) => (
                    <div
                      key={`${o.url ?? "out"}-${idx}`}
                      className="group relative overflow-hidden rounded-md border border-border"
                    >
                      {o.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={o.url}
                          alt={`output-${idx}`}
                          className="h-auto w-full transition-transform group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                          Sin URL pública
                        </div>
                      )}
                      {o.url && (
                        <a
                          href={o.url}
                          target="_blank"
                          rel="noreferrer"
                          className="absolute right-2 top-2 rounded-md bg-background/90 p-1.5 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100"
                          aria-label="Descargar imagen"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

interface RefinedPreviewProps {
  wasStructured: boolean;
  optimizedPrompt: string;
  negativePrompt?: string;
}

/**
 * Muestra, debajo del textarea de "Prompt refinado", qué texto se va a enviar
 * realmente al provider. Es una pista visual para evitar el bug clásico de
 * pegar el JSON completo y superar el límite de 1500 chars del provider.
 */
function RefinedPreview({
  wasStructured,
  optimizedPrompt,
  negativePrompt,
}: Readonly<RefinedPreviewProps>) {
  const length = optimizedPrompt.length;
  const overLimit = length >= IMAGE_PROMPT_MAX_CHARS;

  return (
    <div
      className={`rounded-md border p-2.5 text-xs ${
        overLimit ? "border-destructive/40 bg-destructive/5" : "border-border bg-muted/40"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
          <FileJson className="h-3.5 w-3.5" />
          {wasStructured ? "JSON del refiner detectado" : "Texto libre (no se detectó JSON)"}
        </span>
        <Badge variant={overLimit ? "destructive" : "outline"}>
          {length} / {IMAGE_PROMPT_MAX_CHARS} chars
        </Badge>
      </div>

      <p className="mt-1.5 line-clamp-3 font-mono text-[11px] leading-relaxed text-foreground/80">
        {optimizedPrompt || <span className="italic text-muted-foreground">(vacío)</span>}
      </p>

      {negativePrompt && (
        <p className="mt-1.5 line-clamp-2 text-[11px] text-muted-foreground">
          <span className="font-semibold">negativo:</span> {negativePrompt}
        </p>
      )}

      {overLimit && (
        <p className="mt-1.5 text-[11px] text-destructive">
          El provider de imagen rechaza prompts de {IMAGE_PROMPT_MAX_CHARS}+ caracteres.
        </p>
      )}
    </div>
  );
}
