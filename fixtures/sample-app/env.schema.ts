import { z } from "zod";

/**
 * Zod contract for values loaded from `.env` (and other configured env files).
 * Run `bun run check` to see TypeScript-style messages and `.env` line locations
 * when a value does not match (e.g. `NUM_DAYS=three` or `APP_MODE=staging`).
 */
export const envSchema = z.object({
  NUXT_PUBLIC_SITE_URL: z.string().url(),
  API_URL: z.string().url(),
  NUXT_API_SECRET: z.string().min(1),
  CUSTOM_NODE_VAR: z.string(),
  VITE_FEATURE: z.string(),
  /** Parsed with `z.coerce.number()` — non-numeric strings fail like a bad TS assignment. */
  NUM_DAYS: z.coerce.number().int().positive(),
  APP_MODE: z.enum(["development", "production"]),
  /** Present for secret-scanner fixture lines; not a real secret. */
  SECRET_ONLY_IN_ENV: z.string(),
});
