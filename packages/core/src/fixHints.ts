import type { IssueCode } from "./types.js";

/** Order used by CLI and studio when grouping issues. */
export const ISSUE_DISPLAY_ORDER: IssueCode[] = [
  "secret.exposed",
  "schema.invalid_value",
  "schema.missing_required",
  "schema.unknown_key",
  "env.missing_in_env",
  "env.missing_in_example",
  "env.duplicate_key",
  "env.empty_value",
  "usage.undocumented",
  "usage.unused",
  "usage.dynamic_access",
  "usage.vue_parse_error",
];

/** Guidance shown after findings (human / UI). */
export const FIX_HINTS: Record<IssueCode, string> = {
  "secret.exposed":
    "Remove the secret from source control, rotate/revoke it, and load it via environment variables or a secret manager. Ensure `.env` is gitignored. Use `secretAllowlist` in config only for known false positives.",
  "schema.invalid_value":
    "Update the value in your `.env` file to satisfy `env.schema.ts` (Zod), or adjust the schema if the constraint is wrong.",
  "schema.missing_required":
    "Add the missing key to your `.env` (or mark it optional / provide a default in `env.schema.ts`).",
  "schema.unknown_key":
    "Add the key to `env.schema.ts` if it should be validated, or remove it from `.env.example` if it should not be part of the contract.",
  "env.missing_in_env":
    "Add the listed keys to your local `.env` (or the env files in `envcheck` config), using `.env.example` as a template.",
  "env.missing_in_example":
    "Document the key in `.env.example` (placeholders are fine), or run `envcheck check --fix-example` to append missing keys.",
  "env.duplicate_key":
    "Keep a single definition per key in each env file; remove or merge duplicate lines.",
  "env.empty_value":
    "Set a real value for the key, or disable `reportEmptyEnvValues` in config if empty is intentional.",
  "usage.undocumented":
    "Add the key to `.env.example` (and docs). If it is framework-provided, add it to `ignoreUndocumentedKeys` in config.",
  "usage.unused":
    "Remove stale keys from `.env.example`, or reference them in code / `runtimeConfig` if they are still required.",
  "usage.dynamic_access":
    "Prefer literal access like `process.env.MY_KEY` where possible. For dynamic keys, add `// envcheck: used MY_KEY` (or legacy `// env-check: used MY_KEY`) in that file.",
  "usage.vue_parse_error":
    "Fix Vue SFC syntax or compiler errors in that file so envcheck can parse `<script>` blocks. Until then, env usage inside the file may be incomplete.",
};
