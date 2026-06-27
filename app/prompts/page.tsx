"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Wand2,
  Loader2,
  AlertCircle,
  Sparkles,
  Copy,
  Check,
  Download,
  FileJson,
  Sliders,
} from "lucide-react";
import { MINIMAX_MODELS } from "@/lib/minimax/models";
import { CapabilityBanner } from "@/components/capability/capability-banner";

type Modality = "image" | "video" | "speech" | "music";

interface RefineResponse {
  ok: boolean;
  data?: {
    optimized_prompt?: string;
    negative_prompt?: string | null;
    rationale?: string;
    parameters?: Record<string, string | null | undefined>;
    warnings?: string[];
  };
  model?: string;
  usage?: Record<string, unknown>;
  error?: { kind: string; message: string };
}

export default function PromptsPage() {
  const [modality, setModality] = useState<Modality>("image");
  const [raw, setRaw] = useState("");
  const [style, setStyle] = useState("");
  const [model, setModel] = useState<string>(MINIMAX_MODELS.text[0]);
  const [response, setResponse] = useState<RefineResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleRefine() {
    if (!raw.trim()) return;
    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/minimax/prompts/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality,
          rawPrompt: raw,
          style: style || undefined,
          model,
          outputFormat: "structured-json",
        }),
      });
      const data: RefineResponse = await res.json();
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

  const params = response?.data?.parameters;

  const jsonString = useMemo(() => {
    if (!response?.ok || !response.data) return null;
    const clean = {
      optimized_prompt: response.data.optimized_prompt ?? null,
      negative_prompt: response.data.negative_prompt ?? null,
      rationale: response.data.rationale ?? null,
      parameters: response.data.parameters ?? null,
      ...(response.data.warnings && response.data.warnings.length > 0
        ? { warnings: response.data.warnings }
        : {}),
    };
    return JSON.stringify(clean, null, 2);
  }, [response]);

  async function handleCopy() {
    if (!jsonString) return;
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback silencioso: el textarea sigue siendo seleccionable.
    }
  }

  function handleDownload() {
    if (!jsonString) return;
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `refined-${modality}-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Wand2 className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Refinador de prompts</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Convierte ideas simples en prompts estructurados por modalidad.
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="text" planBlockedMessage="Los modelos de texto están siempre habilitados." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Elige modalidad, modelo e idea</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="modality">Modalidad</Label>
                <Select
                  id="modality"
                  value={modality}
                  onChange={(e) => setModality(e.target.value as Modality)}
                >
                  <option value="image">Imagen</option>
                  <option value="video">Video</option>
                  <option value="speech">Speech / TTS</option>
                  <option value="music">Música</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">Modelo</Label>
                <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                  {MINIMAX_MODELS.text.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="raw">
                <Sparkles className="mr-1.5 inline h-3.5 w-3.5" />
                Prompt crudo
              </Label>
              <Textarea
                id="raw"
                rows={5}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder="Ej: foto de un auto rojo en la noche, estilo cinematográfico"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="style">
                <Sliders className="mr-1.5 inline h-3.5 w-3.5" />
                Estilo
                <span className="ml-1 text-xs font-normal text-muted-foreground">(opcional)</span>
              </Label>
              <Input
                id="style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                placeholder="cinematic, oil painting, anime…"
              />
            </div>

            <Separator />

            <Button onClick={handleRefine} disabled={loading || !raw.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="animate-spin" />
                  Refinando…
                </>
              ) : (
                <>
                  <Wand2 />
                  Refinar prompt
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Resultado estructurado del refiner</CardDescription>
          </CardHeader>
          <CardContent>
            {!response && !loading && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Wand2 className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">El resultado aparecerá aquí</p>
                  <p className="text-xs text-muted-foreground">
                    Escribe una idea y ejecútala a través del refiner.
                  </p>
                </div>
              </div>
            )}

            {loading && (
              <div className="space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            )}

            {!loading && response && !response.ok && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Error en el refinador</AlertTitle>
                <AlertDescription>{response.error?.message}</AlertDescription>
              </Alert>
            )}

            {!loading && response?.ok && response.data && (
              <Tabs defaultValue="structured" className="space-y-3">
                <TabsList>
                  <TabsTrigger value="structured">
                    <FileJson className="mr-1.5 h-3.5 w-3.5" />
                    Legible
                  </TabsTrigger>
                  <TabsTrigger value="json">JSON</TabsTrigger>
                </TabsList>

                <TabsContent value="structured" className="space-y-3 text-sm">
                  <div className="space-y-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      Optimized prompt
                    </span>
                    <p className="rounded-md bg-muted p-3 text-sm leading-relaxed">
                      {response.data.optimized_prompt}
                    </p>
                  </div>
                  {response.data.negative_prompt && (
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">
                        Negative prompt
                      </span>
                      <p className="rounded-md bg-muted p-3 text-sm leading-relaxed">
                        {response.data.negative_prompt}
                      </p>
                    </div>
                  )}
                  {response.data.rationale && (
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">Rationale</span>
                      <p className="text-sm">{response.data.rationale}</p>
                    </div>
                  )}
                  {params && (
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">Parameters</span>
                      <ul className="mt-1 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                        {Object.entries(params).map(([k, v]) => (
                          <li key={k} className="rounded-md bg-muted px-2 py-1.5">
                            <span className="font-medium">{k}:</span> {v ?? "—"}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {response.data.warnings && response.data.warnings.length > 0 && (
                    <Alert variant="warning">
                      <AlertCircle />
                      <AlertTitle>Warnings</AlertTitle>
                      <AlertDescription>
                        <ul className="list-inside list-disc space-y-1">
                          {response.data.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </AlertDescription>
                    </Alert>
                  )}
                </TabsContent>

                <TabsContent value="json" className="space-y-2">
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopy} disabled={copied}>
                      {copied ? (
                        <>
                          <Check /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy /> Copiar
                        </>
                      )}
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleDownload}>
                      <Download /> Descargar
                    </Button>
                  </div>
                  {jsonString && (
                    <Textarea
                      readOnly
                      value={jsonString}
                      className="h-80 resize-y font-mono text-xs leading-relaxed"
                      onFocus={(e) => e.currentTarget.select()}
                    />
                  )}
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
