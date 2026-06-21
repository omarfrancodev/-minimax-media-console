import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatCurrency } from "@/lib/utils";

export async function RecentGenerations() {
  const items = await prisma.generation.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generaciones recientes</CardTitle>
        <CardDescription>Últimas 8 ejecuciones registradas</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aún no hay generaciones. Empieza con una imagen o un prompt.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="muted">{g.modality}</Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {g.model}
                    </span>
                    <StatusBadge status={g.status} />
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {g.title ?? g.inputSummary ?? g.prompt ?? "—"}
                  </p>
                </div>
                <div className="shrink-0 text-right text-xs text-muted-foreground">
                  <div>{formatDate(g.createdAt)}</div>
                  <div>{formatCurrency(g.estimatedCostUsd)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: Readonly<{ status: string }>) {
  const tone = statusTone(status);
  return <Badge tone={tone}>{status}</Badge>;
}

function statusTone(status: string): "success" | "danger" | "info" | "muted" {
  if (status === "completed") return "success";
  if (status === "failed") return "danger";
  if (status === "running") return "info";
  return "muted";
}
