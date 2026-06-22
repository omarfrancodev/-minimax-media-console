import type { NextConfig } from "next";

/**
 * Nota sobre Turbopack + lib/storage/local-files.ts
 * ------------------------------------------------
 * El módulo combina `path.resolve(process.cwd(), LOCAL_STORAGE_ROOT)` con
 * una variable de entorno. Turbopack emite un warning NFT ("Encountered
 * unexpected file in NFT list") porque no puede trazar estáticamente el
 * filesystem en build-time. El warning es informativo: el build termina
 * con "Compiled successfully" y la app funciona en runtime.
 *
 * Estado del intento de suprimirlo (todas siguen generando el warning):
 *   - `turbopack.ignoreIssue` con path glob (solo aplica a `next dev`).
 *   - Comentario turbopackIgnore inline antes de process.cwd.
 *   - Lazy require de node:process.
 *
 * Decisión: aceptar el warning como conocido. El módulo es server-only,
 * solo se ejecuta en Route Handlers con `runtime = "nodejs"` y los accesos
 * están validados para limitarse a `./storage`. Si Turbopack corrige el
 * comportamiento en versiones futuras, el warning desaparecerá sin cambios.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
