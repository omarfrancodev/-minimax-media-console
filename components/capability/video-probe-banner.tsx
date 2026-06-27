"use client";

import * as React from "react";
import { FlaskConical, CheckCircle2, Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useCapabilities } from "@/hooks/use-capabilities";
import { MINIMAX_MODELS } from "@/lib/minimax/models";

/**
 * Banner contextual que aparece en las páginas de video (t2v/i2v) SOLO cuando:
 *   - el plan permite video, Y
 *   - existe un CapabilityCheck previo con status != "available", O no existe.
 *
 * No aparece si el plan no permite video (lo maneja `CapabilityBanner`).
 * No aparece si el último probe fue exitoso.
 */
export function VideoProbeBanner() {
  const { data, isLoading, refresh } = useCapabilities();
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (isLoading || !data) return null;

  const videoFeature = data.features.video;
  // El plan ya bloqueó video: el CapabilityBanner general ya se encarga.
  if (videoFeature?.enabled !== "probe_required" && videoFeature?.enabled !== "true") {
    return null;
  }

  const lastProbe = data.probes.find((p) => p.feature === "video");
  if (lastProbe?.status === "available") {
    // El último probe fue exitoso, no hace falta CTA.
    return null;
  }

  async function runQuickProbe() {
    if (!confirm("¿Ejecutar un probe de capacidad? Esto consume 1 unidad de tu cuota diaria.")) {
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/minimax/video/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MINIMAX_MODELS.video[0],
          duration: 6,
          resolution: "768P",
          confirmConsumption: true,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error?.message ?? "Error al ejecutar probe");
        return;
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red");
    } finally {
      setRunning(false);
    }
  }

  return (
    <Alert variant="warning">
      <FlaskConical />
      <AlertTitle className="flex items-center justify-between gap-2">
        <span>Probe de capacidad pendiente</span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void refresh()}
            aria-label="Refrescar estado"
            disabled={running}
          >
            <RefreshCw className="h-3 w-3" />
          </Button>
          <Button size="sm" onClick={runQuickProbe} disabled={running}>
            {running ? (
              <>
                <Loader2 className="animate-spin" />
                Probando…
              </>
            ) : (
              <>
                <FlaskConical className="h-3 w-3" />
                Ejecutar probe
              </>
            )}
          </Button>
        </div>
      </AlertTitle>
      <AlertDescription className="space-y-1">
        {error && (
          <p className="text-xs text-destructive">
            <AlertCircle className="mr-1 inline h-3 w-3" />
            {error}
          </p>
        )}
        {lastProbe?.status === "failed" && (
          <p className="text-xs">
            El último probe falló. Puedes reintentar.
          </p>
        )}
        {lastProbe?.status === "blocked" && (
          <p className="text-xs">
            El último probe fue bloqueado por el provider. Verifica permisos de tu cuenta.
          </p>
        )}
        {!lastProbe && (
          <p className="text-xs">
            Ejecuta un probe para validar acceso. El probe consume 1 unidad de tu cuota
            diaria de video.
          </p>
        )}
        {lastProbe?.status === "available" && (
          <p className="flex items-center gap-1 text-xs text-success">
            <CheckCircle2 className="h-3 w-3" />
            Probe exitoso. Ya puedes generar videos.
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}