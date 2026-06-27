"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, FlaskConical, CreditCard, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useCapabilities } from "@/hooks/use-capabilities";

interface CapabilityBannerProps {
  featureId: string;
  /** Override del mensaje por defecto cuando el feature está plan-blocked. */
  planBlockedMessage?: string;
}

/**
 * Banner superior que se muestra cuando una capability no se puede ejecutar.
 * Se oculta si la feature sí está disponible.
 *
 * Diferencia con `CapabilityBlocked`: este NO oculta el contenido de la página,
 * solo añade un aviso contextual arriba. Útil para pantallas que aún dejan
 * al usuario explorar aunque no pueda ejecutar la acción principal.
 */
export function CapabilityBanner({
  featureId,
  planBlockedMessage,
}: Readonly<CapabilityBannerProps>) {
  const { data, isLoading, canExecute, isVideoQuotaExhausted, refresh } = useCapabilities();

  if (isLoading || !data) return null;
  if (canExecute(featureId) && !(featureId === "video" && isVideoQuotaExhausted)) {
    return null;
  }

  const feature = data.features[featureId];
  const reason = feature?.reason;

  // Cuota agotada (video)
  if (featureId === "video" && isVideoQuotaExhausted) {
    return (
      <Alert variant="warning">
        <AlertTriangle />
        <AlertTitle>Cuota diaria de video agotada</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>
            Has alcanzado el límite de hoy ({data.quotas.video.dailyQuota} generaciones/día).
            Se reinicia a las 00:00 hora local.
          </span>
          <Button variant="outline" size="sm" onClick={() => refresh()}>
            <RefreshCw className="h-3 w-3" />
            Reintentar
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  // Plan bloquea
  if (reason === "plan_blocked") {
    return (
      <Alert variant="destructive">
        <CreditCard />
        <AlertTitle>Tu plan ({data.plan.label}) no incluye esta capacidad</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>
            {planBlockedMessage ??
              (featureId === "video"
                ? "Video está disponible en Max (3/día) y Ultra (5/día). Plus no incluye video."
                : "Esta capacidad no está incluida en tu plan actual.")}
          </span>
          <Button asChild size="sm" variant="outline">
            <Link href="/settings">Cambiar plan</Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  // (kill switch de env eliminado: el plan es la única fuente de verdad)

  // Video requiere probe
  if (featureId === "video") {
    return (
      <Alert>
        <FlaskConical />
        <AlertTitle>Video requiere un probe de capacidad</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>
            Antes de generar videos necesitas validar el acceso con un probe. Esto consume
            una unidad de tu cuota diaria.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link href="/video">Ir al probe</Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}