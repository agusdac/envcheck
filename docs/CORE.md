# Core package (`@agusdac/envcheck-core`) — module logic

This document summarizes how the main pieces fit together and what each layer does. Source lives under [`packages/core/src`](../packages/core/src).

## High-level flow

```mermaid
flowchart TB
  loadConfig[loadConfig]
  runCheck[runCheck]
  discover[discoverSourceFiles / discoverSecretScanFiles]
  envCollect[collectEnvSnapshots / exampleKeys / readExampleMap]
  scanTs[scanTypeScriptLike / scanVueFile]
  nuxt[extractNuxtRuntimeConfigKeys]
  secrets[scanFileForSecrets]
  schema[loadEnvSchema / validateEnvAgainstSchema]
  issues[Issue array]
  loadConfig --> runCheck
  runCheck --> discover
  runCheck --> envCollect
  runCheck --> scanTs
  runCheck --> nuxt
  runCheck --> secrets
  runCheck --> schema
  discover --> issues
  envCollect --> issues
  scanTs --> issues
  nuxt --> issues
  secrets --> issues
  schema --> issues
```

## Configuration

| Module | Role |
|--------|------|
| [`config.ts`](../packages/core/src/config.ts) | Loads `.envcheckrc.json` / `.envcheckrc` (validated JSON), then `envcheck.config.ts` / `.mjs` via `jiti` / dynamic `import` (legacy `env-check.config.*` still loads if the new default names are absent). Merges onto [`defaultConfig.ts`](../packages/core/src/defaultConfig.ts). If both default-named `.ts` and `.mjs` exist, both are merged (JSON → TS → MJS) and a **warning** is printed. Load failures throw (no silent fallback). |
| [`types.ts`](../packages/core/src/types.ts) | `EnvCheckConfig`, `Issue`, `Report`, severities, issue codes. |
| [`initConfig.ts`](../packages/core/src/initConfig.ts) | `discoverEnvFilenamesAtRoot` (non-recursive `.env*` minus example templates), `buildEnvCheckConfigTs` for `envcheck init`. |
| [`baseline.ts`](../packages/core/src/baseline.ts) | Baseline file parse/load, issue fingerprints, merge for `--update-baseline`. See [BASELINE.md](./BASELINE.md). |

## Project root helpers

| Function | Role |
|----------|------|
| [`findProjectRoot`](../packages/core/src/projectRoot.ts) | Walks upward from a directory for `package.json`, `nuxt.config.*`, or `.env.example`; stops at git work tree top when applicable. |
| [`resolveExplicitRoot`](../packages/core/src/projectRoot.ts) | Resolves `--root`; for relative paths, walks ancestors until `path.join(dir, root)` exists. |

## Env file parsing

| Function | Role |
|----------|------|
| [`parseDotenv` / `parseDotenvDetailed`](../packages/core/src/parseDotenv.ts) | Line-based KEY=value parsing, `export` prefix, quotes, duplicate-key detection, and **1-based line** per key (for schema / editor diagnostics). |
| [`collectEnvSnapshots`](../packages/core/src/envCollect.ts) | Reads configured `envFiles` per root into key sets + values. |
| [`exampleKeys` / `readExampleMap`](../packages/core/src/envCollect.ts) | Keys from `.env.example` (or configured `exampleFile`). |
| [`writeDotenvFileFromEntries`](../packages/core/src/writeDotenvFile.ts) | Line-preserving merge of a `Map` of entries into an existing dotenv file (or create new); duplicate-line handling + warnings. |
| [`FIX_HINTS` / `ISSUE_DISPLAY_ORDER`](../packages/core/src/fixHints.ts) | Shared “how to fix” copy and issue ordering for CLI / studio. |

## File discovery

| Function | Role |
|----------|------|
| [`discoverSourceFiles`](../packages/core/src/discoverFiles.ts) | `fast-glob` for `*.{ts,tsx,vue,...}` under each root, filtered with `ignore` (`.gitignore` + config `ignorePatterns`), optionally **git-tracked only**. |
| [`discoverSecretScanFiles`](../packages/core/src/discoverFiles.ts) | Broader globs for secret scan; respects `.gitignore` unless overridden; same git-tracked filter when enabled. |
| [`gitFiles.ts`](../packages/core/src/gitFiles.ts) | `git ls-files` / `git rev-parse` helpers. |

## Code scanning (usage)

| Module | Role |
|--------|------|
| [`scanTs.ts`](../packages/core/src/scanTs.ts) | `ts-morph`: `process.env.X`, `import.meta.env.X` (skips Vite built-ins), element-access forms, dynamic-access counting; regex for `useRuntimeConfig()` chains and `// envcheck: used KEY` (legacy `// env-check: used`). |
| [`scanVue.ts`](../packages/core/src/scanVue.ts) | `@vue/compiler-sfc` → script blocks → same TS scan. |
| [`nuxtConfig.ts`](../packages/core/src/nuxtConfig.ts) | TypeScript `createProgram` walk: `defineNuxtConfig({ runtimeConfig })` → flattened env keys (`NUXT_*` / `NUXT_PUBLIC_*`) via camelCase → snake tokens. |

## Rules inside `runCheck`

[`runCheck.ts`](../packages/core/src/runCheck.ts) orchestrates, per configured `roots`:

1. **Drift:** keys in example vs union of env files; duplicate keys; optional empty values.
2. **Undocumented:** referenced keys (from scan + Nuxt runtime keys) not in `.env.example` (minus `ignoreUndocumentedKeys`).
3. **Unused:** keys in example never referenced (if `reportUnused`).
4. **Dynamic access:** info when `process.env[dynamic]` / `import.meta.env[dynamic]` seen.
5. **Secrets:** each candidate file → [`scanFileForSecrets`](../packages/core/src/secrets/scanSecrets.ts) (patterns from [`patterns.ts`](../packages/core/src/secrets/patterns.ts) + entropy heuristic).
6. **Schema:** optional `env.schema.ts` → Zod `safeParse` on env map; unknown example keys vs schema shape.

## Outputs / exit helpers

| Module | Role |
|--------|------|
| [`exitCode.ts`](../packages/core/src/exitCode.ts) | Maps `Report.summary` + `failOn` to exit code `0` / `1`. |
| [`sarif.ts`](../packages/core/src/sarif.ts) | Builds SARIF JSON for `secret.exposed` issues. |
| [`fixExample.ts`](../packages/core/src/fixExample.ts) | Appends missing keys to `.env.example` when `--fix-example` is used. |

## Schema

| Module | Role |
|--------|------|
| [`validateSchema.ts`](../packages/core/src/schema/validateSchema.ts) | `jiti`/`import` of `env.schema.ts`; `validateEnvAgainstSchema` emits Zod issues as `schema.*` codes. |

See [SCHEMA.md](./SCHEMA.md) for **env variable types** (Zod), distinct from TypeScript types in source.
