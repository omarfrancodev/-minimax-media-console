"use client";

import * as React from "react";
import {
  Grid3x3,
  List,
  Search,
  X,
  Download,
  Trash2,
  Maximize2,
  Info,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useFiles } from "@/hooks/use-files";
import {
  useFilesViewStore,
  type FilesModalityFilter,
  type FilesView,
} from "@/stores/use-files-view-store";
import { FileCard } from "@/components/files/file-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { LocalFileRow } from "@/lib/storage/query-files";

interface FilesBrowserProps {
  onOpenItem?: (item: LocalFileRow) => void;
  onOpenDetails?: (item: LocalFileRow) => void;
  onDeleteItem?: (item: LocalFileRow) => void;
  /**
   * Si se pasa, el componente NO hace su propio fetch sino que usa estos items.
   * Útil cuando el padre necesita el array completo para construir un visor
   * con navegación entre items.
   */
  externalItems?: LocalFileRow[];
}

const MODALITIES: ReadonlyArray<{ value: FilesModalityFilter; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "image", label: "Imagen" },
  { value: "video", label: "Video" },
  { value: "speech", label: "Speech" },
  { value: "music", label: "Música" },
];

function buildContentUrl(path: string | null): string | null {
  if (!path) return null;
  return `/api/minimax/files/content?path=${encodeURIComponent(path)}`;
}

export function FilesBrowser({
  onOpenItem,
  onOpenDetails,
  onDeleteItem,
  externalItems,
}: Readonly<FilesBrowserProps>) {
  const view = useFilesViewStore((s) => s.view);
  const modality = useFilesViewStore((s) => s.modality);
  const search = useFilesViewStore((s) => s.search);
  const setView = useFilesViewStore((s) => s.setView);
  const toggleView = useFilesViewStore((s) => s.toggleView);
  const setModality = useFilesViewStore((s) => s.setModality);
  const setSearch = useFilesViewStore((s) => s.setSearch);

  // Debounce search
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetched = useFiles({
    modality: modality === "all" ? undefined : modality,
    search: debouncedSearch || undefined,
    take: 100,
  });
  const items = externalItems ?? fetched.items;
  const isLoading = externalItems ? false : fetched.isLoading;
  const total = externalItems ? externalItems.length : fetched.total;

  // Selección múltiple
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  // Reset selección cuando cambian los items (ej. tras filtro)
  const prevFilterKey = React.useRef(`${modality}::${debouncedSearch}`);
  React.useEffect(() => {
    const next = `${modality}::${debouncedSearch}`;
    if (next !== prevFilterKey.current) {
      prevFilterKey.current = next;
       
      setSelected(new Set());
    }
  }, [modality, debouncedSearch]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i.id)));
    }
  }

  function clearSelection() {
    setSelected(new Set());
  }

  const selectedItems = React.useMemo(
    () => items.filter((i) => selected.has(i.id)),
    [items, selected],
  );

  function downloadOne(item: LocalFileRow) {
    const url = buildContentUrl(item.outputPath);
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = item.outputPath?.split("/").pop() ?? `${item.id}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadSelected() {
    for (const it of selectedItems) downloadOne(it);
  }

  function copySelectedUrls() {
    const urls = selectedItems
      .map((i) => buildContentUrl(i.outputPath))
      .filter((u): u is string => u !== null);
    if (urls.length === 0) return;
    navigator.clipboard.writeText(urls.join("\n"));
  }

  function deleteSelected() {
    if (selectedItems.length === 0) return;
    if (
      !confirm(
        `¿Eliminar ${selectedItems.length} archivo(s)? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    for (const it of selectedItems) {
      onDeleteItem?.(it);
    }
    clearSelection();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={modality} onValueChange={(v) => setModality(v as FilesModalityFilter)}>
          <TabsList>
            {MODALITIES.map((m) => (
              <TabsTrigger key={m.value} value={m.value}>
                {m.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar…"
              className="pl-8"
              aria-label="Buscar archivos"
            />
          </div>
          <div className="flex items-center gap-1 rounded-md border border-border p-0.5">
            <Button
              variant={view === "gallery" ? "default" : "ghost"}
              size="icon"
              onClick={() => setView("gallery")}
              aria-label="Vista galería"
              aria-pressed={view === "gallery"}
              className="h-7 w-7"
            >
              <Grid3x3 className="h-4 w-4" />
            </Button>
            <Button
              variant={view === "table" ? "default" : "ghost"}
              size="icon"
              onClick={() => setView("table")}
              aria-label="Vista tabla"
              aria-pressed={view === "table"}
              className="h-7 w-7"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Bulk actions toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/20 p-2">
        <div className="flex items-center gap-2">
          <Checkbox
            checked={items.length > 0 && selected.size === items.length}
            onCheckedChange={toggleSelectAll}
            aria-label="Seleccionar todo"
            disabled={items.length === 0}
            className="ml-1"
          />
          <span className="text-xs text-muted-foreground">
            {selected.size > 0
              ? `${selected.size} seleccionado${selected.size === 1 ? "" : "s"}`
              : `${total} ${total === 1 ? "archivo" : "archivos"}`}
          </span>
          {selected.size > 0 && (
            <Button variant="ghost" size="sm" onClick={clearSelection} className="h-7 px-2 text-xs">
              <X className="h-3 w-3" />
              Limpiar
            </Button>
          )}
        </div>
        {selected.size > 0 && (
          <div className="flex items-center gap-1">
            {selected.size === 1 && onOpenItem && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenItem(selectedItems[0])}
                className="h-7 text-xs"
              >
                <Maximize2 className="h-3 w-3" />
                Visor
              </Button>
            )}
            {selected.size === 1 && onOpenDetails && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenDetails(selectedItems[0])}
                className="h-7 text-xs"
              >
                <Info className="h-3 w-3" />
                Detalles
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={downloadSelected} className="h-7 text-xs">
              <Download className="h-3 w-3" />
              Descargar ({selected.size})
            </Button>
            <Button variant="outline" size="sm" onClick={copySelectedUrls} className="h-7 text-xs">
              <Copy className="h-3 w-3" />
              Copiar URLs
            </Button>
            {onDeleteItem && (
              <Button
                variant="outline"
                size="sm"
                onClick={deleteSelected}
                className="h-7 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3 w-3" />
                Eliminar ({selected.size})
              </Button>
            )}
          </div>
        )}
      </div>

      {view === "gallery" ? (
        <GalleryView
          items={items}
          isLoading={isLoading}
          selected={selected}
          onToggleSelect={toggleSelect}
          onOpen={onOpenItem}
          onOpenDetails={onOpenDetails}
          onDelete={onDeleteItem}
        />
      ) : (
        <TableView
          items={items}
          isLoading={isLoading}
          selected={selected}
          onToggleSelect={toggleSelect}
          onOpen={onOpenItem}
          onOpenDetails={onOpenDetails}
          onDelete={onDeleteItem}
        />
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-12 text-center">
      <div className="rounded-full bg-muted p-3">
        <Search className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function GalleryView({
  items,
  isLoading,
  selected,
  onToggleSelect,
  onOpen,
  onOpenDetails,
  onDelete,
}: {
  items: LocalFileRow[];
  isLoading: boolean;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onOpen?: (item: LocalFileRow) => void;
  onOpenDetails?: (item: LocalFileRow) => void;
  onDelete?: (item: LocalFileRow) => void;
}) {
  if (items.length === 0 && !isLoading) {
    return <EmptyState message="No hay archivos con los filtros actuales." />;
  }
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => (
        <FileCard
          key={item.id}
          item={item}
          onOpen={onOpen}
          onOpenDetails={onOpenDetails}
          onDelete={onDelete}
          selected={selected.has(item.id)}
          onToggleSelect={onToggleSelect}
        />
      ))}
    </div>
  );
}

function TableView({
  items,
  isLoading,
  selected,
  onToggleSelect,
  onOpen,
  onOpenDetails,
  onDelete,
}: {
  items: LocalFileRow[];
  isLoading: boolean;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onOpen?: (item: LocalFileRow) => void;
  onOpenDetails?: (item: LocalFileRow) => void;
  onDelete?: (item: LocalFileRow) => void;
}) {
  if (items.length === 0 && !isLoading) {
    return <EmptyState message="No hay archivos con los filtros actuales." />;
  }
  return (
    <div className="rounded-md border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Checkbox
                checked={items.length > 0 && selected.size === items.length}
                onCheckedChange={() => {
                  if (selected.size === items.length) {
                    items.forEach((i) => onToggleSelect(i.id));
                  } else {
                    items.forEach((i) => onToggleSelect(i.id));
                  }
                }}
                aria-label="Seleccionar todo"
              />
            </TableHead>
            <TableHead>Modalidad</TableHead>
            <TableHead>Modelo</TableHead>
            <TableHead>Prompt</TableHead>
            <TableHead className="text-right">Fecha</TableHead>
            <TableHead className="text-right">Costo</TableHead>
            <TableHead className="w-32 text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((g) => (
            <TableRow
              key={g.id}
              className={selected.has(g.id) ? "bg-primary/5" : undefined}
            >
              <TableCell>
                <Checkbox
                  checked={selected.has(g.id)}
                  onCheckedChange={() => onToggleSelect(g.id)}
                  aria-label="Seleccionar"
                />
              </TableCell>
              <TableCell>
                <Badge variant="muted">{g.modality}</Badge>
              </TableCell>
              <TableCell>
                <span className="font-mono text-xs">{g.model}</span>
              </TableCell>
              <TableCell>
                <p className="max-w-md truncate text-xs">
                  {g.title ?? g.inputSummary ?? g.prompt ?? "—"}
                </p>
              </TableCell>
              <TableCell className="text-right text-xs text-muted-foreground">
                {formatDate(new Date(g.createdAt))}
              </TableCell>
              <TableCell className="text-right font-mono text-xs">
                {formatCurrency(g.estimatedCostUsd)}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
                  {onOpen && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onOpen(g)}
                      aria-label="Visor"
                      title="Visor"
                      className="h-7 w-7"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {onOpenDetails && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onOpenDetails(g)}
                      aria-label="Detalles"
                      title="Detalles"
                      className="h-7 w-7"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(g)}
                      aria-label="Eliminar"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}