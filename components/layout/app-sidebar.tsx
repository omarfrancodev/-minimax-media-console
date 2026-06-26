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
  Settings,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useCapabilities } from "@/hooks/use-capabilities";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const NAV_GROUPS: ReadonlyArray<{
  label: string;
  items: ReadonlyArray<NavItem>;
}> = [
  {
    label: "General",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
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
  },
  {
    label: "Biblioteca",
    items: [{ href: "/files", label: "Archivos", icon: FolderOpen }],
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
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      isActive
                        ? "text-foreground"
                        : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">Plan</span>
          <Badge variant={data?.plan.plan === "unknown" ? "muted" : "default"} className="text-[10px]">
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

export function MobileNav() {
  const pathname = usePathname();
  // Mobile usa los 5 items principales del grupo "Crear"
  const mobileItems = [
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
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-[10px] font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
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