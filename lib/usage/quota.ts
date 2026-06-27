/**
 * Re-export desde quota-server para mantener compatibilidad de imports.
 * Este archivo NO contiene `import "server-only"` para poder ser testeado.
 * Las funciones que llaman a prisma deben importarse únicamente desde
 * Route Handlers / Server Components.
 */

export {
  getVideoQuotaUsage,
  isVideoQuotaExhausted,
  type VideoQuotaUsage,
} from "@/lib/usage/quota-server";