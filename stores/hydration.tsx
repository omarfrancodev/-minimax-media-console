"use client";

import * as React from "react";

/**
 * Wrapper SSR-safe para Zustand stores con persist.
 *
 * Zustand con `persist` rehidrata de localStorage en el cliente. En SSR/SSG
 * el estado inicial es el de defaults, lo que provoca mismatch si el HTML
 * del servidor no coincide con el primer render del cliente.
 *
 * Este componente espera al primer paint del cliente antes de renderizar los
 * children, garantizando que el primer render del cliente vea el estado rehidratado.
 */
export function StoreHydration({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    // Patrón estándar para hidratación SSR-safe de Zustand.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true);
  }, []);

  if (!hydrated) {
    // Placeholder invisible: no bloquea layout, evita mismatch.
    return <div aria-hidden style={{ visibility: "hidden" }}>{children}</div>;
  }

  return <>{children}</>;
}