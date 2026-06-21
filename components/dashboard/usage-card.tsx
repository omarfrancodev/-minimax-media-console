"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

interface UsageState {
  status: "idle" | "loading" | "ok" | "error";
  data?: unknown;
  capturedAt?: string;
  message?: string;
}

export function UsageCard() {
  const [state, setState] = useState<UsageState>({ status: "idle" });

  async function fetchUsage() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/minimax/usage/remains", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setState({
          status: "ok",
          data: data.data,
          capturedAt: data.capturedAt,
        });
      } else {
        setState({
          status: "error",
          message: data.error?.message ?? "Sin acceso a usage/remains",
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido";
      setState({ status: "error", message: msg });
    }
  }

  useEffect(() => {
    void fetchUsage();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Token Plan / usage</CardTitle>
        <CardDescription>Último snapshot persistido en SQLite</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {state.status === "ok" && (
          <>
            <Badge tone="success">Snapshot capturado</Badge>
            <p className="text-xs text-muted-foreground">
              {formatDate(state.capturedAt)}
            </p>
            <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-[11px] leading-snug">
              {JSON.stringify(state.data, null, 2)}
            </pre>
          </>
        )}
        {state.status === "loading" && <Badge tone="muted">Cargando…</Badge>}
        {state.status === "error" && (
          <>
            <Badge tone="warning">Sin snapshot</Badge>
            <p className="text-xs text-muted-foreground">{state.message}</p>
          </>
        )}
        {state.status === "idle" && <Badge tone="muted">Sin consultar</Badge>}
        <Button variant="outline" size="sm" onClick={fetchUsage} disabled={state.status === "loading"}>
          Reintentar snapshot
        </Button>
      </CardContent>
    </Card>
  );
}
