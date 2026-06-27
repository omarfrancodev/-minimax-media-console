"use client";

import { useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Sparkles, Wand2, Loader2, Download, AlertCircle, ImagePlus, X, FolderOpen } from "lucide-react";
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
import { FilePickerDialog } from "@/components/files/file-picker-dialog";
import { useImageFormStore } from "@/stores/use-image-form-store";
import { IMAGE_ASPECT_RATIOS } from "@/lib/minimax/models";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface GenerateResponse {
  ok: boolean;
  generationId?: string;
  storedPath?: string | null;
  storedSize?: number | null;
  outputs?: Array<{ url: string | null; localPath: string | null }>;
  error?: { kind: string; message: string };
}

export default function I2IPage() {
  // i2i: usa el store compartido pero exige subjectReferences.length > 0.
  const form = useImageFormStore();
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GenerateResponse | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lightboxItems: LightboxItem[] = useMemo(() => {
    if (!response?.ok || !response.outputs) return [];
    return response.outputs
      .map((o, i): LightboxItem | null => {
        const src = o.localPath
          ? `/api/minimax/files/content?path=${encodeURIComponent(o.localPath)}`
          : o.url;
        if (!src) return null;
        return {
          id: `out-${i}`,
          src,
          alt: `i2i-output-${i}`,
          downloadName: o.localPath?.split("/").pop() ?? `i2i-${i}.png`,
          meta: `I2I · ${form.model} · n=${form.n} · refs=${form.subjectReferences.length}`,
        };
      })
      .filter((x): x is LightboxItem => x !== null);
  }, [response, form.model, form.n, form.subjectReferences.length]);

  async function handleGenerate() {
    if (!form.subjectReferences.length) return;
    if (!form.prompt.trim() && !form.refined.trim()) return;
    setLoading(true);
    setResponse(null);
    try {
      const subjectReferences = form.subjectReferences.map((ref) => ({
        type: "character" as const,
        imageFile: ref.dataUrl ?? (ref.fileId ? String(ref.fileId) : ""),
      })).filter((r) => r.imageFile.length > 0);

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
          subjectReferences,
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

  function handleDropFiles(files: FileList) {
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const reader = new FileReader();
      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : undefined;
        form.addSubjectRef({ id, name: file.name, dataUrl, fileId: undefined });
      };
      reader.readAsDataURL(file);
    }
  }

  function handlePickerSelect(item: LocalFileRow) {
    if (!item.outputPath) return;
    const url = `/api/minimax/files/content?path=${encodeURIComponent(item.outputPath)}`;
    form.addSubjectRef({
      id: `local-${item.id}`,
      name: item.title ?? item.inputSummary ?? item.outputPath,
      dataUrl: url,
      fileId: undefined,
    });
  }

  function openOutputLightbox(idx: number) {
    setLightboxIndex(idx);
    setLightboxOpen(true);
  }

  const canGenerate = form.subjectReferences.length > 0 && (form.prompt.trim() || form.refined.trim());

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/image" className="hover:underline">
            Imagen
          </a>
          <span>/</span>
          <span className="text-foreground">Image-to-image</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImagePlus className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Image-to-image</h1>
          <Badge variant="muted" className="ml-2">
            I2I
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Genera variaciones a partir de imágenes de referencia (subject_reference). Para
          generación sin referencias, usa{" "}
          <a href="/image/t2i" className="font-medium text-primary hover:underline">
            text-to-image
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="image" planBlockedMessage="Image-to-image requiere Max o Ultra." />

      {/* Subject references - componente destacado, no mezclado */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-primary" />
              Subject references
              <Badge variant="muted" className="text-[10px]">
                {form.subjectReferences.length}/3
              </Badge>
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              Hasta 3 imágenes de tipo &quot;character&quot;
            </span>
          </CardTitle>
          <CardDescription>
            Sube hasta 3 imágenes. El provider intentará preservar al sujeto en las generaciones.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length > 0) handleDropFiles(e.dataTransfer.files);
            }}
            className={`rounded-md border-2 border-dashed p-4 text-center text-sm transition-colors ${
              dragging ? "border-primary bg-primary/5" : "border-border bg-muted/30"
            }`}
          >
            <p className="text-muted-foreground">Arrastra imágenes aquí, o</p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                Subir
              </Button>
              <Button variant="outline" size="sm" type="button" onClick={() => setPickerOpen(true)}>
                <FolderOpen className="h-3.5 w-3.5" />
                Desde mis archivos
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleDropFiles(e.target.files);
                }}
              />
            </div>
          </div>

          {form.subjectReferences.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {form.subjectReferences.map((ref) => (
                <div key={ref.id} className="group relative overflow-hidden rounded-md border border-border">
                  {ref.dataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ref.dataUrl}
                      alt={ref.name ?? "ref"}
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                      file_id: {ref.fileId ?? "?"}
                    </div>
                  )}
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute right-1 top-1 h-6 w-6 opacity-0 group-hover:opacity-100"
                    onClick={() => form.removeSubjectRef(ref.id)}
                    aria-label="Eliminar referencia"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                  <div className="absolute bottom-0 left-0 right-0 truncate bg-black/60 px-1 py-0.5 text-[10px] text-white">
                    {ref.name ?? "ref"}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Alert variant="info">
              <ImagePlus />
              <AlertTitle>Sube al menos 1 imagen de referencia</AlertTitle>
              <AlertDescription>
                Image-to-image requiere subject references para funcionar. Sin ellas, cambia a
                text-to-image.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Prompt + parámetros</CardTitle>
            <CardDescription>Cómo quieres que evolucione la referencia</CardDescription>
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
                value={form.prompt}
                onChange={(e) => form.setPrompt(e.target.value)}
                placeholder="Mismo personaje en una escena de playa al atardecer"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="aspect">Aspect</Label>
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

            <Button onClick={handleGenerate} disabled={!canGenerate || loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Generando…
                </>
              ) : (
                <>
                  <Sparkles />
                  Generar {form.n} {form.n === 1 ? "variación" : "variaciones"}
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Resultados · click para fullscreen</CardDescription>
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
                    Sube una referencia y describe cómo quieres que evolucione.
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
                    I2I generada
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
                            onClick={() => openOutputLightbox(idx)}
                            className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Abrir imagen ${idx + 1} en visor`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={`i2i-${idx}`}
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
                            aria-label="Descargar"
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
        onSelect={handlePickerSelect}
        accept="image"
        title="Elegir subject reference"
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