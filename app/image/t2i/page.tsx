"use client";

import { useState } from "react";
import { Image as ImageIcon, Sparkles, Wand2, Loader2, Download, AlertCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { ImageLightbox, type LightboxItem } from "@/components/media/image-lightbox";
import type { LocalFileRow } from "@/lib/storage/query-files";
import { IMAGE_ASPECT_RATIOS } from "@/lib/minimax/models";
import { useImageFormStore, type SubjectRefState } from "@/stores/use-image-form-store";
import { FilePickerDialog } from "@/components/files/file-picker-dialog";

interface GenerateResponse {
  ok: boolean;
  generationId?: string;
  storedPath?: string | null;
  storedSize?: number | null;
  outputs?: Array<{ url: string | null; localPath: string | null }>;
  error?: { kind: string; message: string };
}

export default function T2IPage() {
  // Esta vista SOLO usa text-to-image. La función i2i vive en /image/i2i.
  // El store se reutiliza (mismo dominio), pero forzamos sin subject refs.
  const form = useImageFormStore();
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GenerateResponse | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  function clearSubjectRefs() {
    // En t2i no hay refs; si el usuario llegó aquí con refs cargadas, las limpiamos
    // para que la generación no falle por plan.
    if (form.subjectReferences.length > 0) {
      form.setSubjectRefs([]);
    }
  }

  const lightboxItems: LightboxItem[] = (response?.outputs ?? [])
    .map((o, i): LightboxItem | null => {
      const src = o.localPath
        ? `/api/minimax/files/content?path=${encodeURIComponent(o.localPath)}`
        : o.url;
      if (!src) return null;
      return {
        id: `out-${i}`,
        src,
        alt: `t2i-output-${i}`,
        downloadName: o.localPath?.split("/").pop() ?? `t2i-${i}.png`,
        meta: `T2I · ${form.model} · n=${form.n}`,
      };
    })
    .filter((x): x is LightboxItem => x !== null);

  function openLightbox(idx: number) {
    setLightboxIndex(idx);
    setLightboxOpen(true);
  }

  async function handleGenerate() {
    clearSubjectRefs();
    if (!form.prompt.trim() && !form.refined.trim()) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: form.refined.trim() || form.prompt.trim(),
          refinedPrompt: form.refined.trim() ? form.refined : undefined,
          model: form.model,
          aspectRatio: form.aspectRatio,
          width: form.width,
          height: form.height,
          n: form.n,
          seed: form.seed,
          responseFormat: "url",
          usePromptOptimizer: form.usePromptOptimizer,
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
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/image" className="hover:underline">
            Imagen
          </a>
          <span>/</span>
          <span className="text-foreground">Text-to-image</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImageIcon className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Text-to-image</h1>
          <Badge variant="muted" className="ml-2">
            T2I
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Genera imágenes desde un prompt de texto. Sin imágenes de referencia — para eso usa{" "}
          <a href="/image/i2i" className="font-medium text-primary hover:underline">
            image-to-image
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="image" planBlockedMessage="Image-to-image requiere Max o Ultra." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Prompt</CardTitle>
            <CardDescription>Texto crudo + prompt refinado opcional</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt">
                <Wand2 className="mr-1.5 inline h-3.5 w-3.5" />
                Prompt
              </Label>
              <Textarea
                id="prompt"
                rows={5}
                value={form.prompt}
                onChange={(e) => form.setPrompt(e.target.value)}
                placeholder="Una ciudad futurista al atardecer, niebla volumétrica, vista aérea"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="refined">
                <Sparkles className="mr-1.5 inline h-3.5 w-3.5" />
                Prompt refinado (opcional)
              </Label>
              <Textarea
                id="refined"
                rows={3}
                value={form.refined}
                onChange={(e) => form.setRefined(e.target.value)}
                placeholder="Pega aquí el JSON del refiner…"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select
                  id="model"
                  value={form.model}
                  onChange={(e) => form.setModel(e.target.value as "image-01" | "image-01-live")}
                >
                  <option value="image-01">image-01</option>
                  <option value="image-01-live">image-01-live</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aspect">Aspect ratio</Label>
                <Select
                  id="aspect"
                  value={form.aspectRatio}
                  onChange={(e) => form.setAspect(e.target.value)}
                >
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
                  max={9}
                  value={form.n}
                  onChange={(e) => form.setN(Number(e.target.value) || 1)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="width">Width</Label>
                <Input
                  id="width"
                  type="number"
                  min={512}
                  max={2048}
                  step={8}
                  placeholder="opcional"
                  value={form.width ?? ""}
                  onChange={(e) => form.setWidth(e.target.value ? Number(e.target.value) : undefined)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="height">Height</Label>
                <Input
                  id="height"
                  type="number"
                  min={512}
                  max={2048}
                  step={8}
                  placeholder="opcional"
                  value={form.height ?? ""}
                  onChange={(e) => form.setHeight(e.target.value ? Number(e.target.value) : undefined)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seed">Seed</Label>
                <Input
                  id="seed"
                  type="number"
                  placeholder="opcional"
                  value={form.seed ?? ""}
                  onChange={(e) => form.setSeed(e.target.value ? Number(e.target.value) : undefined)}
                />
              </div>
            </div>

            <Separator />

            <Button
              onClick={handleGenerate}
              disabled={loading || (!form.prompt.trim() && !form.refined.trim())}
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
                  Generar {form.n} {form.n === 1 ? "imagen" : "imágenes"}
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Resultados de la generación</CardDescription>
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
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{response.error?.message}</AlertDescription>
              </Alert>
            )}

            {!loading && response?.ok && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    <Sparkles className="mr-1 h-3 w-3" />
                    T2I generada
                  </Badge>
                  {Boolean(response.storedSize) && (
                    <Badge variant="outline">
                      {Math.round((response.storedSize ?? 0) / 1024)} KB
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {response.outputs?.map((o, idx) => {
                    const src = o.localPath
                      ? `/api/minimax/files/content?path=${encodeURIComponent(o.localPath)}`
                      : o.url;
                    return (
                      <div
                        key={`${o.url ?? "out"}-${idx}`}
                        className="group relative overflow-hidden rounded-md border border-border"
                      >
                        {src ? (
                          <button
                            type="button"
                            onClick={() => openLightbox(idx)}
                            className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Abrir imagen ${idx + 1} en visor`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={`t2i-${idx}`}
                              className="h-auto w-full transition-transform group-hover:scale-[1.02]"
                            />
                          </button>
                        ) : (
                          <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                            Sin URL pública
                          </div>
                        )}
                        {src && (
                          <a
                            href={src}
                            target="_blank"
                            rel="noreferrer"
                            className="absolute right-2 top-2 rounded-md bg-background/90 p-1.5 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100"
                            aria-label="Descargar imagen"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <FilePickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={() => {
          /* t2i no usa subject refs, picker solo se abre por error; cerramos sin hacer nada */
          setPickerOpen(false);
        }}
        accept="image"
        title="Elegir imagen"
      />

      <ImageLightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        items={lightboxItems}
        initialIndex={lightboxIndex}
        onIndexChange={setLightboxIndex}
      />
    </div>
  );
}