import { z } from "zod";

/**
 * Validación server-side de variables de entorno.
 * Este módulo es la única fuente de verdad para configuración.
 * La API key nunca debe llegar al cliente.
 */

const boolLike = z
  .union([z.boolean(), z.string()])
  .transform((v) => {
    if (typeof v === "boolean") return v;
    const normalized = v.toLowerCase().trim();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0" || normalized === "") return false;
    return normalized;
  });

const featureMode = z.enum(["true", "false", "probe_required"]);

const envSchema = z.object({
  MINIMAX_API_KEY: z.string().min(1, "MINIMAX_API_KEY es requerida"),
  MINIMAX_API_HOST: z
    .string()
    .url()
    .default("https://api.minimax.io"),
  MINIMAX_TOKEN_PLAN_REMAINS_URL: z
    .string()
    .url()
    .default("https://www.minimax.io/v1/token_plan/remains"),
  MINIMAX_KEY_TYPE: z.enum(["subscription", "pay_as_you_go"]).default("subscription"),
  DATABASE_URL: z.string().default("file:./dev.db"),
  LOCAL_STORAGE_ROOT: z.string().default("./storage"),
  DEFAULT_TEXT_MODEL: z.string().default("MiniMax-M3"),
  DEFAULT_PROMPT_REFINER_MODEL: z.string().default("MiniMax-M3"),
  ENABLE_VIDEO: featureMode.default("probe_required"),
  ENABLE_VOICE_CLONE: boolLike.default(false),
  ENABLE_VOICE_DESIGN: boolLike.default(false),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(
      `Configuración inválida. Revisa .env.local.\n${issues}`,
    );
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Devuelve true si la API key parece estar configurada (no vacía).
 * No expone el valor.
 */
export function hasApiKey(): boolean {
  const key = process.env.MINIMAX_API_KEY;
  return typeof key === "string" && key.trim().length > 0;
}

/**
 * Máscara de API key para mostrar en UI.
 * Ej: "sk-abc...xyz"
 */
export function maskApiKey(): string | null {
  const key = process.env.MINIMAX_API_KEY;
  if (!key || key.length < 8) return null;
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}
