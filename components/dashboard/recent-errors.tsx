import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export async function RecentErrors() {
  const items = await prisma.generation.findMany({
    where: { status: "failed" },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Errores recientes</CardTitle>
        <CardDescription>Últimos 5 fallos registrados</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin errores recientes.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((g) => (
              <li key={g.id} className="rounded-md border border-border p-2">
                <div className="flex items-center gap-2 text-xs">
                  <Badge tone="danger">{g.errorCode ?? "error"}</Badge>
                  <span className="font-mono text-muted-foreground">
                    {g.modality} · {g.model}
                  </span>
                  <span className="ml-auto text-muted-foreground">
                    {formatDate(g.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {g.errorMessage ?? "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
