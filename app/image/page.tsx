"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IMAGE_ASPECT_RATIOS, MINIMAX_MODELS } from "@/lib/minimax/models";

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
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Generación de imágenes</h1>
        <p className="text-sm text-muted-foreground">
          Modelo <span className="font-mono">{MINIMAX_MODELS.image[0]}</span> con prompt refinado
          opcional.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Prompt + parámetros</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Prompt</span>
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Una ciudad futurista al atardecer…"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">
                Prompt refinado (opcional, sobrescribe al prompt crudo)
              </span>
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm"
                rows={3}
                value={refined}
                onChange={(e) => setRefined(e.target.value)}
                placeholder="Pega aquí el JSON del refiner…"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Modelo</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {MINIMAX_MODELS.image.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Aspect ratio</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value)}
                >
                  {IMAGE_ASPECT_RATIOS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">N</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={n}
                  onChange={(e) => setN(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                />
              </label>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={loading || (!prompt.trim() && !refined.trim())}
            >
              {loading ? "Generando…" : "Generar imagen"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Resultado e historial local</CardDescription>
          </CardHeader>
          <CardContent>
            {!response && <p className="text-sm text-muted-foreground">Sin resultados aún.</p>}
            {response && !response.ok && (
              <div className="space-y-2">
                <Badge tone="danger">Error</Badge>
                <p className="text-sm">{response.error?.message}</p>
              </div>
            )}
            {response?.ok && (
              <div className="space-y-3">
                <Badge tone="success">Generada · {response.storedPath ?? "sin storage"}</Badge>
                {response.outputs?.map((o, idx) => (
                  <div
                    key={`${o.url ?? "out"}-${idx}`}
                    className="overflow-hidden rounded-md border border-border"
                  >
                    {o.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.url} alt={`output-${idx}`} className="h-auto w-full" />
                    ) : (
                      <div className="p-4 text-xs text-muted-foreground">Sin URL pública</div>
                    )}
                  </div>
                ))}
                {Boolean(response.storedSize) && (
                  <p className="text-xs text-muted-foreground">
                    Guardado: {Math.round((response.storedSize ?? 0) / 1024)} KB
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
