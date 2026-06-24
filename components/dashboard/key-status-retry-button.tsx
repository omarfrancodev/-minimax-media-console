"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

interface CheckResult {
  status: "ok" | "error";
  modelCount?: number;
  message?: string;
}

function countModels(payload: unknown): number | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const obj = payload as { data?: unknown };
  if (Array.isArray(obj.data)) return obj.data.length;
  if (
    obj.data &&
    typeof obj.data === "object" &&
    Array.isArray((obj.data as { data?: unknown[] }).data)
  ) {
    return (obj.data as { data: unknown[] }).data.length;
  }
  return undefined;
}

export function KeyStatusRetryButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<CheckResult | null>(null);

  function handleClick() {
    startTransition(async () => {
      try {
        const res = await fetch("/api/minimax/models", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data.ok) {
          setResult({ status: "ok", modelCount: countModels(data.data) });
        } else {
          setResult({
            status: "error",
            message: data.error?.message ?? "No se pudo validar la API key.",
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
        {isPending ? "Validando…" : "Reintentar validación"}
      </Button>
      {result && (
        <div className="flex items-center gap-2">
          {result.status === "ok" ? (
            <Badge variant="success">Reintento OK · {result.modelCount ?? "?"} modelos</Badge>
          ) : (
            <>
              <Badge variant="destructive">Reintento falló</Badge>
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
