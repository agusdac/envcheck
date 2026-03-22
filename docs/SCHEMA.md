# Env variable “types” (validation)

**Runtime env variable types and constraints** are not inferred from TypeScript alone. They are declared with **Zod** in an optional `env.schema.ts` next to your app root (or path set via `schemaPath` in config).

## Where this lives

- Implementation: [`packages/core/src/schema/validateSchema.ts`](../packages/core/src/schema/validateSchema.ts) loads `export const envSchema = z.object({ ... })` (or default export).
- Your project: add `zod` as a dependency and define keys matching `.env` / `.env.example`:

```ts
import { z } from "zod";

export const envSchema = z.object({
  PORT: z.coerce.number().int().positive(),
  NODE_ENV: z.enum(["development", "production", "test"]).optional(),
  FEATURE_X: z.enum(["on", "off"]),
});
```

## Relationship to TypeScript

- **TypeScript types** in `process.env` / `import.meta.env` are separate (e.g. `vite-env.d.ts`, Nuxt generated types). envcheck does not rewrite those.
- **Zod** is the single source of truth for **values** at check time: wrong type, missing required key, or invalid enum → `schema.invalid_value` / `schema.missing_required` issues.

## CLI / config

- `envcheck check` runs schema validation when `env.schema.ts` exists and resolves.
- Use `z.string()`, `z.coerce.number()`, `z.coerce.boolean()`, `z.enum([...])`, `.optional()`, `.default()`, etc., per [Zod docs](https://zod.dev).
- **Diagnostics:** invalid values are reported with **TypeScript-style wording** (e.g. `Type "three" is not assignable to type 'number'`) and, when the key is defined in an env file, the **`file:line`** of that assignment. For VS Code / Cursor, `envcheck check --vscode-problems` prints tab-separated rows for a [problem matcher](https://code.visualstudio.com/docs/editor/tasks#_defining-a-problem-matcher); see [`fixtures/sample-app/.vscode/tasks.json`](../fixtures/sample-app/.vscode/tasks.json).
