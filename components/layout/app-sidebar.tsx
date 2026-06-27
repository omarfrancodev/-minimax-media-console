"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Wand2,
  Image as ImageIcon,
  Mic,
  Music,
  Video,
  FolderOpen,
  Cloud,
  Cpu,
  Settings,
  Sparkles,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useCapabilities } from "@/hooks/use-capabilities";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

/** Grupos con sub-ítems expandibles (los que tienen múltiples capabilities). */
type NavGroup = {
  label: string;
  items: ReadonlyArray<NavItem>;
  /** Sub-ítems que se muestran al expandir el grupo (si tiene). */
  children?: (parentPath: string) => ReadonlyArray<NavItem>;
};

const NAV_GROUPS: ReadonlyArray<NavGroup> = [
  {
    label: "General",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
    children: (parentPath: string) => {
      if (parentPath === "/settings") {
        return [{ href: "/admin/models", label: "Modelos", icon: Cpu }];
      }
      return [];
    },
  },
  {
    label: "Crear",
    items: [
      { href: "/prompts", label: "Prompts", icon: Wand2 },
      { href: "/image", label: "Imagen", icon: ImageIcon },
      { href: "/speech", label: "Speech", icon: Mic },
      { href: "/music", label: "Música", icon: Music },
      { href: "/video", label: "Video", icon: Video },
    ],
    children: (parentPath: string) => {
      if (parentPath === "/image") {
        return [
          { href: "/image/t2i", label: "Text-to-image", icon: ImageIcon },
          { href: "/image/i2i", label: "Image-to-image", icon: ImageIcon },
        ];
      }
      if (parentPath === "/speech") {
        return [
          { href: "/speech/sync", label: "Síncrono", icon: Mic },
          { href: "/speech/async", label: "Async long-form", icon: Mic },
          { href: "/speech/clone", label: "Voice clone", icon: Mic },
          { href: "/speech/design", label: "Voice design", icon: Mic },
        ];
      }
      if (parentPath === "/music") {
        return [
          { href: "/music/generate", label: "Text-to-music", icon: Music },
          { href: "/music/cover", label: "Music cover", icon: Music },
          { href: "/music/lyrics", label: "Lyrics generation", icon: Music },
        ];
      }
      if (parentPath === "/video") {
        return [
          { href: "/video/t2v", label: "Text-to-video", icon: Video },
          { href: "/video/i2v", label: "Image-to-video", icon: Video },
          { href: "/video/fl2v", label: "First & Last frame", icon: Video },
          { href: "/video/s2v", label: "Subject reference", icon: Video },
          { href: "/video/agent", label: "Video Agent", icon: Video },
        ];
      }
      return [];
    },
  },
  {
    label: "Biblioteca",
    items: [{ href: "/files", label: "Archivos", icon: FolderOpen }],
    children: (parentPath: string) => {
      if (parentPath === "/files") {
        return [
          // Visor / browser: la vista principal que esperas ver al
          // expandir el grupo (es donde está el visor integrado).
          { href: "/files", label: "Visor", icon: FolderOpen },
          { href: "/files/manage", label: "Gestión", icon: FolderOpen },
          { href: "/files/uploads", label: "Uploads MiniMax", icon: Cloud },
        ];
      }
      return [];
    },
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { data } = useCapabilities();
  const planLabel = data?.plan.label ?? "Sin configurar";
  const video = data?.quotas.video;
  const hasVideoQuota = video && video.dailyQuota > 0;

  return (
    <aside className="hidden w-60 shrink-0 border-r border-border bg-card md:flex md:flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-border px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">Media Console</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            v0.1 · local
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-3 overflow-y-auto p-3" aria-label="Navegación principal">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
            {group.items.map((item) => (
              <NavRow
                key={`${item.href}::${pathname}`}
                item={item}
                pathname={pathname}
                childrenFor={group.children}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">Plan</span>
          <Badge
            variant={data?.plan.plan === "unknown" ? "muted" : "default"}
            className="text-[10px]"
          >
            {planLabel}
          </Badge>
        </div>
        {hasVideoQuota && (
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Videos hoy</span>
            <Badge
              variant={video.remaining <= 0 ? "destructive" : "outline"}
              className="text-[10px]"
            >
              {video.usedToday}/{video.dailyQuota}
            </Badge>
          </div>
        )}
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          La API key nunca sale del servidor. Salidas en{" "}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px]">./storage</code>.
        </p>
      </div>
    </aside>
  );
}

/**
 * Fila de navegación con soporte para sub-ítems expandibles.
 * Si la ruta actual está dentro del grupo (incluyendo sub-rutas), el grupo
 * se muestra expandido automáticamente.
 */
function NavRow({
  item,
  pathname,
  childrenFor,
}: {
  item: NavItem;
  pathname: string;
  childrenFor?: NavGroup["children"];
}) {
  const children = childrenFor?.(item.href) ?? [];
  const hasChildren = children.length > 0;

  // Detecta si estamos en este item o en una sub-ruta suya.
  const isExactMatch = pathname === item.href;
  const isChildMatch =
    !isExactMatch && hasChildren && children.some((c) => pathname.startsWith(c.href));
  const isActive = isExactMatch || isChildMatch;

  // Por defecto expandimos si la ruta actual es una sub-ruta (o el item
  // exacto). El `key={pathname}` en el padre garantiza que cuando el
  // usuario navega, este componente se re-monta con `open=true` en lugar
  // de depender de un `useEffect` que set-state dentro de un effect.
  const [open, setOpen] = React.useState(isChildMatch || isExactMatch);

  const Icon = item.icon;

  // Estructura del row:
  //   - Padre (con hijos): toda la fila es un <button> que SOLO
  //     togglea expandir/colapsar. NO navega. Para acceder a la
  //     vista del padre hay que seleccionar uno de los sub-ítems.
  //   - Hoja (sin hijos): toda la fila es un <Link> que navega a
  //     item.href.
  // Esto respeta la regla: si agrupa elementos, no redirige.
  const rowInner = (
    <>
      <Icon
        className={cn(
          "h-4 w-4 transition-colors",
          isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
        )}
      />
      <span className="flex-1 text-left">{item.label}</span>
      {hasChildren &&
        (open ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        ))}
    </>
  );

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-current={isExactMatch ? "page" : undefined}
            aria-label={`${open ? "Colapsar" : "Expandir"} ${item.label}`}
            className="flex flex-1 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          >
            {rowInner}
          </button>
        ) : (
          <Link
            href={item.href}
            aria-current={isExactMatch ? "page" : undefined}
            className="flex flex-1 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          >
            {rowInner}
          </Link>
        )}
      </div>
      {hasChildren && open && (
        <ul className="ml-6 mt-0.5 space-y-0.5 border-l border-border pl-2">
          {children.map((child) => {
            const ChildIcon = child.icon;
            const childActive = pathname === child.href;
            return (
              <li key={child.href}>
                <Link
                  href={child.href}
                  aria-current={childActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    childActive
                      ? "bg-accent text-accent-foreground font-medium"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <ChildIcon className="h-3 w-3" />
                  <span className="truncate">{child.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  // Mobile usa los 5 items principales (sin sub-ítems para no saturar).
  const mobileItems: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/image", label: "Imagen", icon: ImageIcon },
    { href: "/speech", label: "Speech", icon: Mic },
    { href: "/video", label: "Video", icon: Video },
    { href: "/files", label: "Archivos", icon: FolderOpen },
  ];
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur md:hidden"
      aria-label="Navegación inferior"
    >
      <ul className="flex items-stretch justify-around px-1 py-1">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-[10px] font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}