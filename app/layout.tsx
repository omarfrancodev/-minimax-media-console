import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SWRProvider } from "@/components/providers/swr-provider";

export const metadata: Metadata = {
  title: "MiniMax Media Console",
  description: "Consola local para explorar y operar capacidades multimedia de MiniMax.",
};

const NAV: Array<{ href: string; label: string }> = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/prompts", label: "Prompts" },
  { href: "/image", label: "Imagen" },
  { href: "/speech", label: "Speech" },
  { href: "/music", label: "Música" },
  { href: "/video", label: "Video" },
  { href: "/files", label: "Archivos" },
  { href: "/settings", label: "Settings" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full">
      <body className="min-h-full bg-background text-foreground">
        <SWRProvider>
          <div className="flex min-h-screen flex-col">
            <header className="border-b border-border bg-background">
              <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4">
                <div className="flex items-center gap-6">
                  <Link href="/dashboard" className="text-lg font-semibold">
                    MiniMax Media Console
                  </Link>
                  <nav className="hidden gap-1 md:flex">
                    {NAV.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </nav>
                </div>
                <div className="text-xs text-muted-foreground">v0.1 · local</div>
              </div>
            </header>
            <main className="flex-1">
              <div className="mx-auto w-full max-w-7xl px-6 py-6">{children}</div>
            </main>
            <footer className="border-t border-border">
              <div className="mx-auto w-full max-w-7xl px-6 py-4 text-xs text-muted-foreground">
                La API key nunca sale del servidor. Las salidas multimedia se guardan en{" "}
                <code className="font-mono">./storage</code>.
              </div>
            </footer>
          </div>
        </SWRProvider>
      </body>
    </html>
  );
}
