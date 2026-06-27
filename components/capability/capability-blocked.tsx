"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, AlertTriangle, FlaskConical, Settings, CreditCard, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCapabilities } from "@/hooks/use-capabilities";

interface CapabilityBlockedProps {
  featureId: string;
  /** Mensaje cuando la feature está disponible pero se quiere ocultar (default "Cargando"). */
  loadingMessage?: string;
}

/**
 * Renderiza un placeholder bloqueado si la capability no se puede ejecutar,
 * siguiendo el motivo exacto (`plan_blocked`, `quota_exhausted`, `probe_required`).
 *
 * Si la feature está disponible, renderiza `children`.
 *
 * Uso:
 *   <CapabilityBlocked featureId="video">
 *     <VideoForm ... />
 *   </CapabilityBlocked>
 */
export function CapabilityBlocked({
  featureId,
  children,
  loadingMessage = "Cargando capabilities…",
}: React.PropsWithChildren<CapabilityBlockedProps>) {
  const { data, isLoading, canExecute, isVideoQuotaExhausted, refresh } = useCapabilities();

  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 animate-spin" />
            {loadingMessage}
          </CardTitle>
        </CardHeader>
      </Card>
    );
  }

  if (canExecute(featureId) && !(featureId === "video" && isVideoQuotaExhausted)) {
    return <>{children}</>;
  }

  const feature = data.features[featureId];
  const reason = feature?.reason;
  const lastProbe = data.probes.find((p) => p.feature === featureId);

  // Cuota agotada (solo video)
  if (featureId === "video" && isVideoQuotaExhausted) {
    return (
      <BlockedCard
        icon={<AlertTriangle className="h-5 w-5 text-warning" />}
        title="Cuota diaria de video agotada"
        description="Has alcanzado el límite de generaciones de video de hoy. La cuota se reinicia a las 00:00 hora local."
        badge="quota_exhausted"
        badgeVariant="warning"
        action={
          <Button variant="outline" size="sm" onClick={() => refresh()}>
            Reintentar
          </Button>
        }
      />
    );
  }

  // Bloqueado por plan
  if (reason === "plan_blocked") {
    return (
      <BlockedCard
        icon={<CreditCard className="h-5 w-5 text-muted-foreground" />}
        title={`Tu plan (${data.plan.label}) no incluye esta capacidad`}
        description={
          featureId === "video"
            ? "Video está disponible en Max (3/día) y Ultra (5/día). Plus no incluye video."
            : "Esta capacidad no está incluida en tu plan actual."
        }
        badge="plan_blocked"
        badgeVariant="muted"
        action={
          <Button asChild size="sm">
            <Link href="/settings">Cambiar plan</Link>
          </Button>
        }
      />
    );
  }

  // Requiere probe
  if (featureId === "video" && !lastProbe) {
    return (
      <BlockedCard
        icon={<FlaskConical className="h-5 w-5 text-info" />}
        title="Video requiere un probe de capacidad"
        description="La primera generación consume cuota. Ejecuta un probe para validar acceso a tu plan."
        badge="probe_required"
        badgeVariant="info"
        action={
          <Button asChild size="sm">
            <Link href="/video">Ir al probe</Link>
          </Button>
        }
      />
    );
  }

  // (kill switch de env eliminado: el plan es la única fuente de verdad)

  // Estado desconocido (video con probe required pero sin probe)
  if (featureId === "video") {
    return (
      <BlockedCard
        icon={<FlaskConical className="h-5 w-5 text-info" />}
        title="Ejecuta primero un probe de capacidad"
        description="Antes de generar videos necesitas validar el acceso con un probe. Esto consume una unidad de cuota."
        badge="probe_required"
        badgeVariant="info"
        action={
          <Button asChild size="sm">
            <Link href="/video">Ir a ejecutar probe</Link>
          </Button>
        }
      />
    );
  }

  // Fallback genérico
  return (
    <BlockedCard
      icon={<Lock className="h-5 w-5 text-muted-foreground" />}
      title="Capacidad no disponible"
      description="Esta capacidad está deshabilitada en tu configuración actual."
      badge="unavailable"
      badgeVariant="muted"
      action={
        <Button asChild size="sm">
          <Link href="/settings">
            <Settings className="h-3.5 w-3.5" />
            Settings
          </Link>
        </Button>
      }
    />
  );
}

function BlockedCard({
  icon,
  title,
  description,
  badge,
  badgeVariant,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  badge: string;
  badgeVariant: "success" | "warning" | "destructive" | "info" | "muted";
  action: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-3">
        <Badge variant={badgeVariant}>{badge}</Badge>
        {action}
      </CardContent>
    </Card>
  );
}