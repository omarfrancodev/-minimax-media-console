"use client";

import * as React from "react";
import { Mic, Mic2, Plus, RefreshCw, Loader2, AlertCircle, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { CapabilityBanner } from "@/components/capability/capability-banner";
import { VoiceCloneWizard } from "@/components/voices/voice-clone-wizard";
import { useVoices, type ClonedVoiceRow } from "@/hooks/use-voices";

function formatRemainingHours(expiresAt: string): string {
  const hours = Math.max(
    0,
    Math.round((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60)),
  );
  if (hours < 24) return `${hours}h restantes`;
  return `${Math.round(hours / 24)}d restantes`;
}

export default function VoiceClonePage() {
  const { system, cloned, refresh, isLoading, error } = useVoices();
  const [wizardOpen, setWizardOpen] = React.useState(false);

  async function handleDelete(voiceId: string) {
    if (!confirm(`¿Eliminar la voz clonada ${voiceId}?`)) return;
    await fetch(`/api/minimax/speech/voices/${encodeURIComponent(voiceId)}`, {
      method: "DELETE",
    });
    await refresh();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <a href="/speech" className="hover:underline">
            Speech
          </a>
          <span>/</span>
          <span className="text-foreground">Voice clone</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Mic2 className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Voice clone</h1>
          <Badge variant="muted" className="ml-2">
            168h TTL
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Crea una voz temporal subiendo una muestra de audio (10s-5min). La voz
          clonada dura 7 días (168h) y luego expira automáticamente. Para generar
          audio de la voz clonada, usa{" "}
          <a href="/speech/sync" className="font-medium text-primary hover:underline">
            T2A síncrono
          </a>{" "}
          o{" "}
          <a href="/speech/async" className="font-medium text-primary hover:underline">
            async
          </a>
          .
        </p>
      </header>

      <Separator />

      <CapabilityBanner featureId="voiceClone" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* CTA principal: lanzar wizard */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Clonar nueva voz</CardTitle>
            <CardDescription>Wizard de 3 pasos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs">
                  1
                </span>
                Sube audio (mp3/m4a/wav, 10s-5min)
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs">
                  2
                </span>
                Configura voice ID y modelo
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs">
                  3
                </span>
                Preview del audio resultante
              </li>
            </ol>
            <Button onClick={() => setWizardOpen(true)} className="w-full">
              <Plus />
              Clonar voz
            </Button>
          </CardContent>
        </Card>

        {/* Voces del sistema (referencia) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Mis voces clonadas</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => void refresh()}>
                <RefreshCw className="h-3 w-3" />
                Refrescar
              </Button>
            </div>
            <CardDescription>
              {cloned.length} activa{cloned.length === 1 ? "" : "s"}. Las voces expiran
              en 7 días automáticamente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-3">
                <AlertCircle />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {isLoading && cloned.length === 0 && (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            )}

            {!isLoading && cloned.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-8 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Mic2 className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Aún no has clonado voces.
                </p>
              </div>
            )}

            {cloned.length > 0 && (
              <ul className="space-y-2">
                {cloned.map((v: ClonedVoiceRow) => (
                  <li
                    key={v.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-card p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Mic2 className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="truncate font-mono text-sm">{v.voiceId}</p>
                        <p className="text-xs text-muted-foreground">
                          {v.model} · {v.kind}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={v.hoursRemaining < 24 ? "warning" : "muted"}>
                        {formatRemainingHours(v.expiresAt)}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(v.voiceId)}
                        aria-label="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Voces del sistema (referencia)</CardTitle>
          <CardDescription>
            No requieren clonado. Usa estas en{" "}
            <a href="/speech/sync" className="text-primary hover:underline">
              síncrono
            </a>{" "}
            o{" "}
            <a href="/speech/async" className="text-primary hover:underline">
              async
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {system.map((s) => (
              <div
                key={s.voiceId}
                className="rounded-md border border-border bg-card p-2 text-xs"
              >
                <p className="truncate font-mono">{s.voiceId}</p>
                <p className="text-muted-foreground">
                  {s.name} · {s.language}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <VoiceCloneWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onSuccess={() => void refresh()}
      />
    </div>
  );
}