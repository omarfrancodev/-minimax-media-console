"use client";

import * as React from "react";
import Link from "next/link";
import {
  Video,
  Mic2,
  MicIcon,
  Lock,
  FlaskConical,
  CreditCard,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCapabilities } from "@/hooks/use-capabilities";

/**
 * Solo las features que pueden cambiar según el plan o env.
 * El resto (text, image, speech, music) están siempre activas en cualquier
 * plan y ya tienen su página dedicada.
 */
const SENSITIVE_FEATURES = ["video", "voiceClone", "voiceDesign"] as const;
type SensitiveFeatureKey = (typeof SENSITIVE_FEATURES)[number];

const FEATURE_META: Record<
  SensitiveFeatureKey,
  { label: string; icon: React.ComponentType<{ className?: string }>; href: string }
> = {
  video: { label: "Video (todas las variantes)", icon: Video, href: "/video" },
  voiceClone: { label: "Voice clone", icon: Mic2, href: "/speech/clone" },
  voiceDesign: { label: "Voice design", icon: MicIcon, href: "/speech/design" },
};

function statusBadge(reason: string | undefined, planLabel: string) {
  switch (reason) {
    case "available":
      return <Badge variant="success">Disponible</Badge>;
    case "plan_blocked":
      return (
        <Badge variant="muted">
          <Lock className="mr-1 h-3 w-3" />
          No en {planLabel}
        </Badge>
      );
    case "probe_required":
      return (
        <Badge variant="info">
          <FlaskConical className="mr-1 h-3 w-3" />
          Requiere probe
        </Badge>
      );
    default:
      return <Badge variant="muted">{reason ?? "Desconocido"}</Badge>;
  }
}

function statusDescription(
  reason: string | undefined,
  planLabel: string,
  key: string,
): string {
  switch (reason) {
    case "available":
      return `Funcionalidad activa en tu plan ${planLabel}.`;
    case "plan_blocked":
      if (key === "video")
        return `Video está disponible en Max (3/día) y Ultra (5/día). Tu plan actual (${planLabel}) no lo incluye.`;
      return `Tu plan actual (${planLabel}) no incluye esta capacidad. Upgrade a Max o Ultra.`;
    case "probe_required":
      return `Disponible tras ejecutar un probe que valide el acceso. La primera generación consume cuota.`;
    default:
      return "";
  }
}

/**
 * Card de Features sensibles al plan.
 *
 * Solo muestra las capabilities que pueden cambiar según el plan o env
 * (`video`, `voiceClone`, `voiceDesign`). Las demás (text, image, speech, music)
 * están siempre activas en cualquier plan y ya tienen su página dedicada,
 * así que listarlas aquí no aporta información.
 *
 * Para ver el detalle técnico de los modelos disponibles, ir a{" "}
 * `/admin/models`.
 */
export function FeaturesCard() {
  const { data, isLoading } = useCapabilities();
  const planLabel = data?.plan.label ?? "—";

  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Features</CardTitle>
          <CardDescription>Cargando…</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Solo iteramos las features sensibles (no las 5 siempre activas).
  const items = SENSITIVE_FEATURES.map((key) => ({
    key,
    cfg: data.features[key],
  })).filter((x) => x.cfg !== undefined) as Array<{
    key: SensitiveFeatureKey;
    cfg: { enabled: string; reason?: string };
  }>;

  // Agrupa por status
  const available = items.filter((i) => i.cfg.reason === "available");
  const probeRequired = items.filter((i) => i.cfg.reason === "probe_required");
  const planBlocked = items.filter((i) => i.cfg.reason === "plan_blocked");
  const other = items.filter(
    (i) => !["available", "probe_required", "plan_blocked"].includes(
      i.cfg.reason ?? "",
    ),
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Features sensibles al plan</CardTitle>
            <CardDescription>
              Solo las capabilities que pueden cambiar según tu plan ({planLabel}) o
              variables de entorno. El resto están siempre activas.
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/settings">
              <CreditCard className="h-3 w-3" />
              Cambiar plan
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {available.length > 0 && (
          <Section title="Disponibles" count={available.length} variant="success">
            {available.map((item) => (
              <FeatureRow
                key={item.key}
                featureKey={item.key}
                reason={item.cfg.reason}
                planLabel={planLabel}
              />
            ))}
          </Section>
        )}
        {probeRequired.length > 0 && (
          <Section title="Requieren probe" count={probeRequired.length} variant="info">
            {probeRequired.map((item) => (
              <FeatureRow
                key={item.key}
                featureKey={item.key}
                reason={item.cfg.reason}
                planLabel={planLabel}
              />
            ))}
          </Section>
        )}
        {planBlocked.length > 0 && (
          <Section title={`No incluidas en ${planLabel}`} count={planBlocked.length} variant="muted">
            {planBlocked.map((item) => (
              <FeatureRow
                key={item.key}
                featureKey={item.key}
                reason={item.cfg.reason}
                planLabel={planLabel}
              />
            ))}
          </Section>
        )}
        {other.length > 0 && (
          <Section title="Estado desconocido" count={other.length} variant="muted">
            {other.map((item) => (
              <FeatureRow
                key={item.key}
                featureKey={item.key}
                reason={item.cfg.reason}
                planLabel={planLabel}
              />
            ))}
          </Section>
        )}

        <div className="rounded-md border border-dashed border-border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
          El resto de las capabilities (text, image, speech, music) están siempre
          habilitadas en tu plan. Para ver el detalle técnico de los modelos, ve a{" "}
          <Link
            href="/admin/models"
            className="font-medium text-primary hover:underline"
          >
            /admin/models
          </Link>
          .
        </div>
      </CardContent>
    </Card>
  );
}

function Section({
  title,
  count,
  variant,
  children,
}: React.PropsWithChildren<{
  title: string;
  count: number;
  variant: "success" | "info" | "muted";
}>) {
  return (
    <section className="space-y-2">
      <header className="flex items-center justify-between">
        <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </h4>
        <Badge variant={variant}>{count}</Badge>
      </header>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">{children}</ul>
    </section>
  );
}

function FeatureRow({
  featureKey,
  reason,
  planLabel,
}: {
  featureKey: SensitiveFeatureKey;
  reason: string | undefined;
  planLabel: string;
}) {
  const meta = FEATURE_META[featureKey];
  const Icon = meta.icon;
  return (
    <li className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate text-sm font-medium">{meta.label}</span>
        </div>
        {statusBadge(reason, planLabel)}
      </div>
      <p className="text-xs text-muted-foreground">
        {statusDescription(reason, planLabel, featureKey)}
      </p>
      <div>
        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
          <Link href={meta.href}>
            Ir
            <ExternalLink className="h-3 w-3" />
          </Link>
        </Button>
      </div>
    </li>
  );
}

