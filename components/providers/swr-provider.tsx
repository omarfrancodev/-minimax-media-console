"use client";

import { SWRConfig } from "swr";
import * as React from "react";

/**
 * SWR provider central.
 *
 * Reglas:
 *   - `revalidateOnFocus` activo para datos del dashboard (key, usage).
 *   - `shouldRetryOnError` desactivado: cada botón de "Reintentar" en la UI
 *     decide si reintentar; no queremos loops silenciosos.
 *   - `dedupingInterval` 5s para evitar ráfagas de polling manual.
 */
const swrConfig = {
  revalidateOnFocus: true,
  shouldRetryOnError: false,
  dedupingInterval: 5_000,
  fetcher: (resource: string, init?: RequestInit) =>
    fetch(resource, init).then((res) => {
      if (!res.ok) {
        const error = new Error(`HTTP ${res.status}`);
        // @ts-expect-error - enriquecemos el error con metadata útil
        error.status = res.status;
        throw error;
      }
      return res.json();
    }),
};

export function SWRProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  return <SWRConfig value={swrConfig}>{children}</SWRConfig>;
}
