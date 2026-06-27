"use client";

import Link from "next/link";
import { useCapabilities } from "@/hooks/use-capabilities";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles } from "lucide-react";

/**
 * Footer persistente con badge de plan + quota usage de video.
 * Mobile-friendly (oculto si el mobile nav está visible).
 */
export function QuotaFooter() {
  const { data, isVideoQuotaExhausted } = useCapabilities();

  if (!data) {
    return (
      <footer className="hidden border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Loader2 className="h-3 w-3 animate-spin" />
            Cargando capabilities…
          </span>
        </div>
      </footer>
    );
  }

  const planLabel = data.plan.label;
  const video = data.quotas.video;
  const hasQuota = video.dailyQuota > 0;

  return (
    <footer className="hidden border-t border-border bg-muted/30 px-4 py-2 text-xs md:block">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="font-medium">Plan:</span>
          <Badge variant={data.plan.plan === "unknown" ? "muted" : "default"}>
            {planLabel}
          </Badge>
        </div>
        {hasQuota ? (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Videos hoy:</span>
            <Badge variant={isVideoQuotaExhausted ? "destructive" : "outline"}>
              {video.usedToday} / {video.dailyQuota}
            </Badge>
          </div>
        ) : (
          <Link
            href="/settings"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {data.plan.plan === "unknown" ? "Configurar plan" : "Upgrade para video"}
          </Link>
        )}
      </div>
    </footer>
  );
}