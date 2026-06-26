"use client";

import * as React from "react";
import { useMemo, useRef, useState } from "react";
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
  Plus,
  X,
  ImagePlus,
  FolderOpen,
} from "lucide-react";
import { IMAGE_ASPECT_RATIOS } from "@/lib/minimax/models";
import { IMAGE_PROMPT_MAX_CHARS } from "@/lib/minimax/image";
import { extractRefinedPrompt } from "@/lib/prompts/extract-refined";
import { useImageFormStore, type SubjectRefState } from "@/stores/use-image-form-store";
import { FilePickerDialog } from "@/components/files/file-picker-dialog";
import { ImageLightbox, type LightboxItem } from "@/components/media/image-lightbox";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface GenerateResponse {
  ok: boolean;
  generationId?: string;
  storedPath?: string | null;
  storedSize?: number | null;
  outputs?: Array<{ url: string | null; localPath: string | null }>;
  error?: { kind: string; message: string };
}

export default function ImagePage() {
  const form = useImageFormStore();
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GenerateResponse | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refinedExtracted = useMemo(() => extractRefinedPrompt(form.refined), [form.refined]);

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
          alt: `output-${i}`,
          downloadName: o.localPath?.split("/").pop() ?? `image-${i}.png`,
          meta: `${form.model} · n=${form.n}`,
        };
      })
      .filter((x): x is LightboxItem => x !== null);
  }, [response, form.model, form.n]);

  async function handleGenerate() {
    const finalPrompt = form.refined.trim() || form.prompt.trim();
    if (!finalPrompt) return;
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
          prompt: finalPrompt,
          refinedPrompt: form.refined.trim() ? form.refined : undefined,
          model: form.model,
          aspectRatio: form.aspectRatio,
          width: form.width,
          height: form.height,
          n: form.n,
          seed: form.seed,
          responseFormat: "url",
          usePromptOptimizer: form.usePromptOptimizer,
          subjectReferences: subjectReferences.length > 0 ? subjectReferences : undefined,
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
    const newRefs: SubjectRefState[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const reader = new FileReader();
      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : undefined;
        form.addSubjectRef({
          id,
          name: file.name,
          dataUrl,
          fileId: undefined,
        });
      };
      reader.readAsDataURL(file);
    }
    if (newRefs.length === 0) {
      // fallback si no se aceptó ninguno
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

  function handleSubjectClick(index: number) {
    if (lightboxItems.length === 0) return;
    setLightboxIndex(index);
    setLightboxOpen(true);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Generación de imágenes</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Modelo <span className="font-mono text-xs">{form.model}</span> con prompt refinado y
          subject references opcionales.
        </p>
      </header>

      <Separator />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Prompt + parámetros + subject references</CardDescription>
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
                value={form.refined}
                onChange={(e) => form.setRefined(e.target.value)}
                placeholder="Pega aquí el JSON del refiner…"
              />
              {form.refined.trim() && (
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

            {/* Subject References */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <ImagePlus className="h-3.5 w-3.5" />
                Subject references
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  (opcional, image-to-image)
                </span>
              </Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  if (e.dataTransfer.files.length > 0) {
                    handleDropFiles(e.dataTransfer.files);
                  }
                }}
                className={`rounded-md border-2 border-dashed p-4 text-center text-sm transition-colors ${
                  dragging
                    ? "border-primary bg-primary/5"
                    : "border-border bg-muted/30"
                }`}
              >
                <p className="text-muted-foreground">
                  Arrastra imágenes aquí, o
                </p>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Subir
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => setPickerOpen(true)}
                  >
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
              {form.subjectReferences.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {form.subjectReferences.map((ref) => (
                    <div
                      key={ref.id}
                      className="group relative overflow-hidden rounded-md border border-border"
                    >
                      {ref.dataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ref.dataUrl}
                          alt={ref.name ?? "ref"}
                          className="aspect-square w-full object-cover"
                        />
                      ) : ref.fileId ? (
                        <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                          file_id: {ref.fileId}
                        </div>
                      ) : (
                        <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                          (sin preview)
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
              )}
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
                  Generar imagen
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Resultado · click para fullscreen</CardDescription>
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
                            onClick={() => handleSubjectClick(idx)}
                            className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Abrir imagen ${idx + 1} en visor`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={`output-${idx}`}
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

interface RefinedPreviewProps {
  wasStructured: boolean;
  optimizedPrompt: string;
  negativePrompt?: string;
}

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