// Shim de Vitest para `server-only`.
// En el bundler de Next.js este módulo lanza error si se importa desde un Client
// Component. En Vitest (Node puro) lo dejamos como no-op para poder testear.
export const serverOnlyMarker = "noop";