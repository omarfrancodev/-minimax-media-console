"use client";

import * as React from "react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import type { VideoQuotaUsage } from "@/lib/usage/quota-server";

interface QuotaBarsProps {
  video: VideoQuotaUsage | undefined;
}

function formatResetAt(d: Date): string {
  return d.toLocaleString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function formatRemaining(remaining: number, quota: number): string {
  if (quota === 0) return "No incluido";
  if (remaining <= 0) return "Agotado";
  return `${remaining} de ${quota}`;
}

/**
 * Barras de progreso por quota. Solo video por ahora.
 */
export function QuotaBars({ video }: Readonly<QuotaBarsProps>) {
  if (!video) {
    return (
      <p className="text-sm text-muted-foreground">
        Cuotas no disponibles. Configura tu plan en Settings.
      </p>
    );
  }

  const pct =
    video.dailyQuota === 0 ? 0 : Math.min(100, Math.round((video.usedToday / video.dailyQuota) * 100));
  const exhausted = video.dailyQuota > 0 && video.remaining <= 0;

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Videos generados hoy</span>
          <span className="font-mono text-xs text-muted-foreground">
            {formatRemaining(video.remaining, video.dailyQuota)}
          </span>
        </div>
        <Progress
          value={pct}
          aria-label="Cuota diaria de video"
          className={exhausted ? "[&>div]:bg-destructive" : undefined}
        />
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Usados: <span className="font-mono">{video.usedToday}</span>
          </span>
          <span>Reset: {formatResetAt(video.resetAt)}</span>
        </div>
        {exhausted && (
          <Badge variant="warning" className="mt-1">
            Cuota agotada — espera al reset
          </Badge>
        )}
      </div>
      {video.dailyQuota === 0 && (
        <p className="text-xs text-muted-foreground">
          Tu plan actual no incluye generación de video. Cambia a Max o Ultra para habilitarlo.
        </p>
      )}
    </div>
  );
}