"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MINIMAX_MODELS } from "@/lib/minimax/models";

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

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Refinador de prompts</h1>
        <p className="text-sm text-muted-foreground">
          Convierte ideas simples en prompts estructurados por modalidad.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>Elige modalidad, modelo e idea</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Modalidad</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={modality}
                  onChange={(e) => setModality(e.target.value as Modality)}
                >
                  <option value="image">Imagen</option>
                  <option value="video">Video</option>
                  <option value="speech">Speech / TTS</option>
                  <option value="music">Música</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block text-muted-foreground">Modelo</span>
                <select
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {MINIMAX_MODELS.text.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Prompt crudo</span>
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm"
                rows={5}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder="Ej: foto de un auto rojo en la noche, estilo cinematográfico"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-muted-foreground">Estilo (opcional)</span>
              <input
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                placeholder="cinematic, oil painting, anime…"
              />
            </label>
            <Button onClick={handleRefine} disabled={loading || !raw.trim()}>
              {loading ? "Refinando…" : "Refinar prompt"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>JSON estructurado listo para usar</CardDescription>
          </CardHeader>
          <CardContent>
            {!response && (
              <p className="text-sm text-muted-foreground">
                El resultado aparecerá aquí.
              </p>
            )}
            {response && !response.ok && (
              <div className="space-y-2">
                <Badge tone="danger">Error</Badge>
                <p className="text-sm">{response.error?.message}</p>
              </div>
            )}
            {response?.ok && response.data && (
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Optimized prompt</span>
                  <p className="rounded-md bg-muted p-2 text-sm">
                    {response.data.optimized_prompt}
                  </p>
                </div>
                {response.data.negative_prompt && (
                  <div>
                    <span className="text-xs text-muted-foreground">Negative prompt</span>
                    <p className="rounded-md bg-muted p-2 text-sm">
                      {response.data.negative_prompt}
                    </p>
                  </div>
                )}
                {response.data.rationale && (
                  <div>
                    <span className="text-xs text-muted-foreground">Rationale</span>
                    <p className="text-sm">{response.data.rationale}</p>
                  </div>
                )}
                {params && (
                  <div>
                    <span className="text-xs text-muted-foreground">Parameters</span>
                    <ul className="mt-1 grid grid-cols-2 gap-1 text-xs">
                      {Object.entries(params).map(([k, v]) => (
                        <li key={k} className="rounded-md bg-muted px-2 py-1">
                          <span className="font-medium">{k}:</span> {v ?? "—"}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {response.data.warnings && response.data.warnings.length > 0 && (
                  <div>
                    <span className="text-xs text-muted-foreground">Warnings</span>
                    <ul className="list-inside list-disc text-xs text-amber-700">
                      {response.data.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
