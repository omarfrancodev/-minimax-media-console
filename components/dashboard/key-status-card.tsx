"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ModelsState {
  status: "idle" | "loading" | "ok" | "error";
  modelCount?: number;
  message?: string;
}

function countModels(payload: unknown): number | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const obj = payload as { data?: unknown };
  if (Array.isArray(obj.data)) return obj.data.length;
  if (obj.data && typeof obj.data === "object" && Array.isArray((obj.data as { data?: unknown[] }).data)) {
    return (obj.data as { data: unknown[] }).data.length;
  }
  return undefined;
}

export function KeyStatusCard() {
  const [state, setState] = useState<ModelsState>({ status: "idle" });

  async function checkKey() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/minimax/models", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        const arr = countModels(data.data);
        setState({ status: "ok", modelCount: arr });
      } else {
        setState({
          status: "error",
          message: data.error?.message ?? "No se pudo validar la API key.",
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido";
      setState({ status: "error", message: msg });
    }
  }

  useEffect(() => {
    void checkKey();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>API key</CardTitle>
        <CardDescription>
          Validación de conectividad contra /v1/models
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          {state.status === "loading" && <Badge tone="muted">Validando…</Badge>}
          {state.status === "ok" && (
            <Badge tone="success">OK · {state.modelCount ?? "?"} modelos visibles</Badge>
          )}
          {state.status === "error" && <Badge tone="danger">Sin conexión</Badge>}
          {state.status === "idle" && <Badge tone="muted">Sin probar</Badge>}
        </div>
        {state.message && (
          <p className="text-xs text-muted-foreground">{state.message}</p>
        )}
        <Button variant="outline" size="sm" onClick={checkKey} disabled={state.status === "loading"}>
          Reintentar validación
        </Button>
      </CardContent>
    </Card>
  );
}
