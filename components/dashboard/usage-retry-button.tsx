"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

interface RetryResult {
  status: "ok" | "error";
  message?: string;
  capturedAt?: string;
}

export function UsageRetryButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<RetryResult | null>(null);

  function handleClick() {
    startTransition(async () => {
      try {
        const res = await fetch("/api/minimax/usage/remains", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data.ok) {
          setResult({ status: "ok", capturedAt: data.capturedAt });
        } else {
          setResult({
            status: "error",
            message: data.error?.message ?? "Sin acceso a usage/remains",
          });
        }
        router.refresh();
      } catch (e) {
        setResult({
          status: "error",
          message: e instanceof Error ? e.message : "Error desconocido",
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" size="sm" onClick={handleClick} disabled={isPending}>
        {isPending ? "Cargando…" : "Reintentar snapshot"}
      </Button>
      {result && (
        <div className="flex items-center gap-2">
          {result.status === "ok" ? (
            <Badge variant="success">Snapshot refrescado</Badge>
          ) : (
            <>
              <Badge variant="destructive">Error</Badge>
              {result.message && (
                <span className="text-xs text-muted-foreground">{result.message}</span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
