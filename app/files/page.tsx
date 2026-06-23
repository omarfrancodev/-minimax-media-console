import { prisma } from "@/lib/db";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { FolderOpen, FileAudio, FileImage, FileVideo, FileText } from "lucide-react";
import { formatDate, formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

function modalityIcon(modality: string) {
  switch (modality) {
    case "image":
      return <FileImage className="h-3.5 w-3.5" />;
    case "video":
      return <FileVideo className="h-3.5 w-3.5" />;
    case "speech":
    case "music":
      return <FileAudio className="h-3.5 w-3.5" />;
    default:
      return <FileText className="h-3.5 w-3.5" />;
  }
}

export default async function FilesPage() {
  const items = await prisma.generation.findMany({
    where: { outputPath: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Archivos locales</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Outputs multimedia guardados en{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">./storage</code>.
        </p>
      </header>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Outputs recientes</CardTitle>
          <CardDescription>Últimos 50 archivos generados</CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
              <div className="rounded-full bg-muted p-3">
                <FolderOpen className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">Sin archivos locales aún</p>
                <p className="text-xs text-muted-foreground">
                  Cuando generes tu primera imagen o audio, aparecerá aquí.
                </p>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Modalidad</TableHead>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead className="text-right">Fecha</TableHead>
                  <TableHead className="text-right">Costo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell>
                      <Badge variant="muted">
                        <span className="mr-1">{modalityIcon(g.modality)}</span>
                        {g.modality}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs">{g.model}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{g.outputMimeType ?? "—"}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs">{g.outputPath}</p>
                        {g.prompt && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {g.prompt}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {formatDate(g.createdAt)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatCurrency(g.estimatedCostUsd)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}