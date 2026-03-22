# Sample Nuxt fixture

Includes `env.schema.ts` so **envcheck** validates `.env` values with Zod (numbers, enums, URLs, etc.). Invalid assignments get **`schema.invalid_value`** errors with the **file and line** of the offending entry—similar to a TypeScript assignment error.

## Try invalid values

1. In `.env`, set e.g. `NUM_DAYS=three` or `APP_MODE=staging`.
2. From the repo root:  
   `bun run envcheck -- check --root fixtures/sample-app --skip-secrets`  
   or from this folder: `bun run check`.

You should see messages like:

- `NUM_DAYS: Type "three" is not assignable to type 'number'.`
- `APP_MODE: Type "staging" is not assignable to "development" | "production".`

## Editor problems (VS Code / Cursor)

From the monorepo root, append machine-readable rows for a task problem matcher:

```bash
bun run envcheck -- check --root fixtures/sample-app --skip-secrets --vscode-problems
```

Or open this directory as the workspace folder and run the **“envcheck: problems (TSV)”** task (see `.vscode/tasks.json`).
