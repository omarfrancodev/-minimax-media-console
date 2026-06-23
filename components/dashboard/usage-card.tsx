import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UsageRetryButton } from "@/components/dashboard/usage-retry-button";
import { getEnv, hasApiKey } from "@/lib/env";
import { recordUsageSnapshot } from "@/lib/usage/tracker";
import { formatDate } from "@/lib/utils";

interface UsageStatus {
  status: "ok" | "error" | "missing";
  data?: unknown;
  capturedAt?: string;
  message?: string;
}

async function fetchUsage(): Promise<UsageStatus> {
  if (!hasApiKey()) {
    return {
      status: "missing",
      message: "MINIMAX_API_KEY no está configurada.",
    };
  }
  const env = getEnv();
  try {
    const res = await fetch(env.MINIMAX_TOKEN_PLAN_REMAINS_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${env.MINIMAX_API_KEY}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    if (!res.ok) {
      return {
        status: "error",
        message: `Error HTTP ${res.status} al consultar usage/remains.`,
      };
    }
    await recordUsageSnapshot("token_plan_remains", parsed);
    return {
      status: "ok",
      data: parsed,
      capturedAt: new Date().toISOString(),
    };
  } catch (e) {
    return {
      status: "error",
      message: e instanceof Error ? e.message : "Error desconocido",
    };
  }
}

export async function UsageCard() {
  const status = await fetchUsage();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Token Plan / usage</CardTitle>
        <CardDescription>Último snapshot persistido en SQLite</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {status.status === "ok" && (
          <>
            <Badge variant="success">Snapshot capturado</Badge>
            <p className="text-xs text-muted-foreground">{formatDate(status.capturedAt)}</p>
            <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-[11px] leading-snug">
              {JSON.stringify(status.data, null, 2)}
            </pre>
          </>
        )}
        {status.status === "error" && (
          <>
            <Badge variant="warning">Sin snapshot</Badge>
            <p className="text-xs text-muted-foreground">{status.message}</p>
          </>
        )}
        {status.status === "missing" && (
          <>
            <Badge variant="warning">Sin API key</Badge>
            <p className="text-xs text-muted-foreground">{status.message}</p>
          </>
        )}
        <UsageRetryButton />
      </CardContent>
    </Card>
  );
}
