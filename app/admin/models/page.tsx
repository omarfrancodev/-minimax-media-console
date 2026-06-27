"use client";

import * as React from "react";
import useSWR from "swr";
import { Cpu, AlertCircle, RefreshCw, Database } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCapabilities } from "@/hooks/use-capabilities";
import {
  MINIMAX_MODELS,
  VIDEO_DURATIONS,
  VIDEO_RESOLUTIONS,
  IMAGE_ASPECT_RATIOS,
} from "@/lib/minimax/models";
import { VIDEO_AGENT_TEMPLATES } from "@/lib/minimax/video";

interface ModelsResponse {
  ok: boolean;
  data?: unknown;
  error?: { kind: string; message: string };
}

function ModelsTable({ rows }: { rows: Array<[string, string]> }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Model</TableHead>
          <TableHead>Uso</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([model, usage]) => (
          <TableRow key={model}>
            <TableCell>
              <code className="font-mono text-xs">{model}</code>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">{usage}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function ModelsPage() {
  const { data: caps } = useCapabilities();
  const { data, error, isLoading, mutate } = useSWR<ModelsResponse>(
    "/api/minimax/models",
    { revalidateOnFocus: true },
  );
  const planLabel = caps?.plan.label ?? "Sin configurar";

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/settings" className="hover:underline">
            Settings
          </a>
          <span>/</span>
          <span className="text-foreground">Modelos</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Cpu className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Modelos</h1>
          <Badge variant="muted" className="ml-2">
            admin
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Catálogo de modelos disponibles según tu plan ({planLabel}). Los modelos se
          filtran automáticamente según las capabilities. Para ver los modelos en vivo
          reportados por el provider, abre{" "}
          <code className="rounded bg-muted px-1 font-mono text-xs">/api/minimax/models</code>
          .
        </p>
      </header>

      <Separator />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Texto / Refiner</CardTitle>
            <CardDescription>Modelos de lenguaje para prompt refining</CardDescription>
          </CardHeader>
          <CardContent>
            <ModelsTable
              rows={MINIMAX_MODELS.text.map((m) => [m, "Refiner de prompts + texto general"])}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Imagen</CardTitle>
            <CardDescription>Modelos text-to-image e image-to-image</CardDescription>
          </CardHeader>
          <CardContent>
            <ModelsTable
              rows={[
                ["image-01", "T2I + I2I (subject_reference). Hasta 9 imágenes por request."],
                [
                  "image-01-live",
                  "T2I + I2I. Disponible según plan. Streaming de baja latencia.",
                ],
              ]}
            />
            <Separator className="my-3" />
            <p className="text-xs text-muted-foreground">Aspect ratios soportados:</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {IMAGE_ASPECT_RATIOS.map((a) => (
                <Badge key={a} variant="muted" className="text-[10px]">
                  {a}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Speech / TTS</CardTitle>
            <CardDescription>6 modelos speech disponibles</CardDescription>
          </CardHeader>
          <CardContent>
            <ModelsTable
              rows={MINIMAX_MODELS.speech.map((m) => [
                m,
                m.includes("hd") ? "Alta calidad (HD)" : "Velocidad (turbo)",
              ])}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Música</CardTitle>
            <CardDescription>music-2.6 + variants cover/free</CardDescription>
          </CardHeader>
          <CardContent>
            <ModelsTable
              rows={MINIMAX_MODELS.music.map((m) => [
                m,
                m.includes("cover")
                  ? "Cover desde audio de referencia"
                  : m.includes("free")
                    ? "Free tier (RPM bajo)"
                    : "Recomendado. Text-to-music.",
              ])}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Video</CardTitle>
            <CardDescription>Modelos según source kind</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ModelsTable
              rows={[
                ...MINIMAX_MODELS.video
                  .filter((m) => m.startsWith("MiniMax-Hailuo"))
                  .map((m) => [m, "T2V / I2V / FL2V / S2V. Cost: ver tabla de pricing."] as [string, string]),
                ...MINIMAX_MODELS.video
                  .filter((m) => m.startsWith("I2V-"))
                  .map((m) => [m, "Image-to-video especializado"] as [string, string]),
                ...MINIMAX_MODELS.video
                  .filter((m) => m.startsWith("T2V-"))
                  .map((m) => [m, "Text-to-video legacy"] as [string, string]),
              ]}
            />
            <Separator className="my-2" />
            <p className="text-xs text-muted-foreground">Resoluciones y duraciones:</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {VIDEO_RESOLUTIONS.map((r) => (
                <Badge key={r} variant="muted" className="text-[10px]">
                  {r}
                </Badge>
              ))}
              {VIDEO_DURATIONS.map((d) => (
                <Badge key={d} variant="muted" className="text-[10px]">
                  {d}s
                </Badge>
              ))}
            </div>
            <Separator className="my-2" />
            <p className="text-xs text-muted-foreground">
              Video Agent templates ({VIDEO_AGENT_TEMPLATES.length}):
            </p>
            <ul className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
              {VIDEO_AGENT_TEMPLATES.map((t) => (
                <li
                  key={t.templateId}
                  className="flex items-center justify-between gap-2 rounded border border-border bg-muted/30 px-2 py-1"
                >
                  <span className="truncate">{t.name}</span>
                  <code className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {t.templateId}
                  </code>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-muted-foreground" />
                Catálogo en vivo del provider
              </CardTitle>
              <CardDescription>
                Respuesta cruda de <code className="font-mono">GET /v1/models</code> (si está
                disponible).
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => void mutate()}>
              <RefreshCw className="h-3 w-3" />
              Refrescar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          )}
          {error && (
            <Alert variant="warning">
              <AlertCircle />
              <AlertTitle>No se pudo obtener el catálogo en vivo</AlertTitle>
              <AlertDescription className="text-xs">
                {error}. El catálogo hardcoded arriba sigue siendo válido; el provider no
                devolvió un JSON parseable.
              </AlertDescription>
            </Alert>
          )}
          {data?.ok && data.data !== undefined && (
            <pre className="max-h-96 overflow-auto rounded-md border border-border bg-muted/30 p-3 font-mono text-[10px]">
              {JSON.stringify(data.data, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
}