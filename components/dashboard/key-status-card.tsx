import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KeyStatusRetryButton } from "@/components/dashboard/key-status-retry-button";
import { minimaxRequest } from "@/lib/minimax/client";
import { MINIMAX_ENDPOINTS } from "@/lib/minimax/endpoints";
import { hasApiKey } from "@/lib/env";

interface KeyStatus {
  status: "ok" | "error" | "missing";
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

async function fetchKeyStatus(): Promise<KeyStatus> {
  if (!hasApiKey()) {
    return {
      status: "missing",
      message: "MINIMAX_API_KEY no está configurada. Añádela a .env.local y reinicia el servidor.",
    };
  }
  const res = await minimaxRequest({
    endpoint: MINIMAX_ENDPOINTS.models,
    method: "GET",
  });
  if (!res.ok) {
    return {
      status: "error",
      message: res.error?.message ?? "No se pudo validar la API key.",
    };
  }
  return {
    status: "ok",
    modelCount: countModels(res.data),
  };
}

export async function KeyStatusCard() {
  const status = await fetchKeyStatus();

  return (
    <Card>
      <CardHeader>
        <CardTitle>API key</CardTitle>
        <CardDescription>Validación de conectividad contra /v1/models</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          {status.status === "ok" && (
            <Badge variant="success">OK · {status.modelCount ?? "?"} modelos visibles</Badge>
          )}
          {status.status === "error" && <Badge variant="destructive">Sin conexión</Badge>}
          {status.status === "missing" && <Badge variant="warning">Sin configurar</Badge>}
        </div>
        {status.message && <p className="text-xs text-muted-foreground">{status.message}</p>}
        <KeyStatusRetryButton />
      </CardContent>
    </Card>
  );
}
