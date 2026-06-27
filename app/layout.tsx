import type { Metadata } from "next";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { SWRProvider } from "@/components/providers/swr-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar, MobileNav } from "@/components/layout/app-sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { CommandPalettePlaceholder } from "@/components/layout/command-palette-placeholder";
import { QuotaFooter } from "@/components/plan/quota-footer";
import { StoreHydration } from "@/stores/hydration";
import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "./globals.css";

export const metadata: Metadata = {
  title: "MiniMax Media Console",
  description: "Consola local para explorar y operar capacidades multimedia de MiniMax.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full" suppressHydrationWarning>
      <body className="min-h-full bg-background text-foreground">
        <ThemeProvider>
          <SWRProvider>
            <TooltipProvider delayDuration={150}>
              <div className="flex min-h-screen flex-col">
                <div className="flex min-h-0 flex-1">
                  <AppSidebar />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/75 md:px-6">
                      <div className="flex flex-1 items-center gap-2">
                        <div className="relative w-full max-w-sm">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            type="search"
                            placeholder="Buscar prompts, generaciones…"
                            className="pl-8"
                            aria-label="Buscar"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <CommandPalettePlaceholder />
                        <Button variant="ghost" size="icon" aria-label="Notificaciones">
                          <Bell className="h-4 w-4" />
                        </Button>
                        <ThemeToggle />
                      </div>
                    </header>

                    <main className="flex-1 pb-20 md:pb-6">
                      <StoreHydration>
                        <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
                          {children}
                        </div>
                      </StoreHydration>
                    </main>
                  </div>
                  <MobileNav />
                </div>
                <QuotaFooter />
              </div>
            </TooltipProvider>
          </SWRProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
