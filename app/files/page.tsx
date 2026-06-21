import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FilesPage() {
  const items = await prisma.generation.findMany({
    where: { outputPath: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Archivos locales</h1>
        <p className="text-sm text-muted-foreground">
          Outputs multimedia guardados en <code className="font-mono">./storage</code>.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Outputs recientes</CardTitle>
          <CardDescription>Últimos 50 archivos generados</CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin archivos locales aún.</p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge tone="muted">{g.modality}</Badge>
                      <span className="font-mono text-xs text-muted-foreground">{g.model}</span>
                      <Badge tone="muted">{g.outputMimeType ?? "—"}</Badge>
                    </div>
                    <p className="mt-1 font-mono text-xs">{g.outputPath}</p>
                    {g.prompt && (
                      <p className="mt-1 truncate text-xs text-muted-foreground">{g.prompt}</p>
                    )}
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
    </div>
  );
}
