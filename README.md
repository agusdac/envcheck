# envcheck

CLI and libraries to **compare env files**, **find undocumented or unused variables**, **scan for leaked secrets**, and **validate env schemas** — optimized for **JavaScript, TypeScript, Vue, and Nuxt** (including Nuxt 4).

## Quick start

```bash
bun install
bun run build
bun run envcheck --help
```

Scaffold config in a project (detects root-level `.env*` files):

```bash
bun run envcheck -- init
# or: npx @agusdac/envcheck-cli init
```

## Usage and project root

- **`-C` / `--chdir <dir>`** (on `check`, `ui` / `studio`, and `init`): resolve `dir` from `process.cwd()`, then run **auto-detect** and **relative `--root`** resolution from that directory instead of from cwd. Use this when your shell stays at a monorepo root but the app lives in a subfolder (e.g. `bun run envcheck -- ui -C fixtures/sample-app`).
- If `-C` is omitted: **`ENV_CHECK_START_DIR`** (absolute or relative to the process cwd) is used when set and the path exists—useful when an IDE or CI task cannot set the shell cwd to the app folder. Then **`INIT_CWD`** if set (some package managers). Otherwise **`process.cwd()`**.
- **Relative `--root` paths** are resolved from the **detection base directory** above (not necessarily `process.cwd()` when using `-C`, `ENV_CHECK_START_DIR`, or `INIT_CWD`).
- **Omit `--root`** to **auto-detect** the project root: starting at the detection base, walk up until a directory contains one of:
  - `package.json`
  - `nuxt.config.ts` / `nuxt.config.js` / `nuxt.config.mjs`
  - `.env.example`  
  Walking stops at the **git work tree root** when you are inside a git repo (so it will not climb above the repository).
- If nothing matches, the CLI exits with code **2** and asks you to pass `--root` explicitly.

From this monorepo’s root (recommended for `bun run envcheck`):

```bash
bun run envcheck -- --root fixtures/sample-app --skip-secrets
# or: detect the app root from the fixture folder while cwd stays at repo root
bun run envcheck -- ui -C fixtures/sample-app --no-open
```

Auto-detect when your shell is already inside an app that has `package.json` (or another marker):

```bash
cd /path/to/your/nuxt-app
envcheck --skip-secrets
```

Absolute path:

```bash
bun run envcheck -- --root /path/to/your/nuxt-app
```

After publishing or with `npx`:

```bash
npx @agusdac/envcheck-cli check --root .
```

If you pass `--root some/relative/path` and it does not exist under cwd, the CLI walks **up to parent directories** and retries `path.resolve(ancestor, root)` until a match exists or the filesystem root is reached (helps when you run from a nested folder like `packages/cli` but point at repo-level paths such as `fixtures/sample-app`).

### Monorepo: cwd vs project root

Auto-detect uses **`process.cwd()`** (or `ENV_CHECK_START_DIR` / `INIT_CWD` / `-C`) as the **starting directory**, then walks **up** to the first folder that has `package.json`, `nuxt.config.*`, or `.env.example`. If you run **`bun run envcheck`** from the **monorepo root**, cwd is the root, so the root `package.json` wins—even if your “current folder” in the editor is a nested app.

**Ways to target a nested app:**

1. **`cd` into the app** and run a script whose cwd stays there. This repo’s [`fixtures/sample-app`](fixtures/sample-app) is a workspace package: `cd fixtures/sample-app && bun run check` (or `bun run ui`).
2. **`-C path/to/app`** or **`--root path/to/app`** from the monorepo root.
3. **`ENV_CHECK_START_DIR=/absolute/path/to/app`** when the runner cannot change cwd.

## Outputs

- Human-readable grouped report (default)
- `--json` for CI and tooling
- `--sarif` for GitHub code scanning (secret findings)
- `--skip-secrets` to skip secret rules
- `--include-gitignored` to widen secret scan past `.gitignore`
- `--fix-example` to append missing referenced keys to `.env.example`

## Configuration

Create `envcheck.config.ts` (or `.envcheckrc.json`) in the project root. Built-in defaults (what you get when a key is omitted) live in [`packages/core/src/defaultConfig.ts`](packages/core/src/defaultConfig.ts).

```ts
import { defineConfig, type EnvCheckConfig } from "@agusdac/envcheck-core";

export default defineConfig({
  roots: ["."],
  envFiles: [".env", ".env.local", ".env.development", ".env.production"],
  exampleFile: ".env.example",
  ignorePatterns: [
    "**/node_modules/**",
    "**/dist/**",
    "**/.nuxt/**",
    "**/.output/**",
    "**/coverage/**",
    "**/.git/**",
  ],
  secretAllowlist: [/EXAMPLE_KEY/],
  secretIgnorePaths: [],
  failOn: "error",
  ignoreUndocumentedKeys: [
    "NODE_ENV",
    "MODE",
    "BASE_URL",
    "DEV",
    "PROD",
    "SSR",
    "CI",
    "DEBUG",
  ],
  reportUnused: true,
  reportEmptyEnvValues: false,
  preferGitTrackedFiles: true,
  showFixHints: true,
  // schemaPath: "./env.schema.ts",
  // configPath: "./envcheck.config.ts",
} satisfies Partial<EnvCheckConfig>);
```

- **`showFixHints`**: when `true` (default), human CLI output includes the “How to fix” block after findings; set `false` for quieter logs. Ignored with `--json` / `--sarif`.
- **`failOn`**: exit-code threshold when you **omit** `--fail-on` on the CLI (`error` | `warning` | `none`). Passing `--fail-on` overrides this value.
- **`-c` / `--config`**: relative paths are resolved from the **project root** (`--root`), not from the shell’s current directory.

JSON equivalent: `.envcheckrc.json` with the same keys (no `RegExp` in `secretAllowlist`; use string patterns only). Malformed JSON or invalid `failOn` / `showFixHints` values cause config load to fail with a clear error.

**Editor validation:** point JSON at [`docs/envcheckrc.schema.json`](docs/envcheckrc.schema.json), for example:

```json
{
  "$schema": "./docs/envcheckrc.schema.json",
  "ignoreUndocumentedKeys": ["NODE_ENV"]
}
```

(Adjust the relative path from your app root, or copy the schema into your repo.)

## Schema (env variable types)

Types for **values** in `.env` are declared with **Zod** in `env.schema.ts`, not via TypeScript alone. See [docs/SCHEMA.md](docs/SCHEMA.md).

Add `env.schema.ts` next to your app root (or set `schemaPath` in config):

```ts
import { z } from "zod";

export const envSchema = z.object({
  API_URL: z.string().url(),
  FEATURE: z.enum(["on", "off"]).optional(),
});
```

Values are read from your configured `.env*` files and validated with Zod (`z.coerce.number()`, etc. supported).

## GitHub Action

See [action/README.md](action/README.md) and `.github/workflows/ci.yml`. Publishing the CLI to npm is required for the `npx`-based action; see [docs/PUBLISHING.md](docs/PUBLISHING.md).

## Publishing to npm

Step-by-step: [docs/PUBLISHING.md](docs/PUBLISHING.md).

## Studio (browser UI)

From your **project directory** (or pass `--root`), start the local Nuxt app. It binds to **127.0.0.1** only, uses a one-time token in the URL, and can **read and write** configured `.env*` files and `.env.example` when you click save.

```bash
bun run envcheck -- ui
# or: envcheck ui --root /path/to/app --port 8787
# or: envcheck studio --no-open   # print URL instead of opening a tab
```

If `apps/studio` is already built (`bun run build:studio`), the CLI runs the production Nitro server; otherwise it runs `bun run dev` in the studio package (contributors).

The UI includes **side-by-side env / .env.example editors**, **Run check** with the same results as the CLI (grouped issues and fix hints), a **light/dark** theme toggle, and a **JSON import** page for pasted `--json` output. With **multiple `roots`** in your config, use the **tabs** above each column to switch the env file and `.env.example` for each root.

## Web report viewer (static)

```bash
cd apps/web && bun install && bun run dev
```

Paste or upload a `--json` report; use **History** to save snapshots locally. Prefer **`envcheck ui`** for an integrated experience.

## Contributing and changelog

- [CONTRIBUTING.md](CONTRIBUTING.md) — setup, commands, layout.
- [CHANGELOG.md](CHANGELOG.md) — release notes.

## Docs

- [docs/BASELINE.md](docs/BASELINE.md) — suppress known findings.
- [docs/SECRETS.md](docs/SECRETS.md) — adding secret patterns and SARIF `ruleId`s.

## Tests

- `bun run test` — runs **all** package test suites (`test:all`).
- `bun run test:core` — [`packages/core/tests`](packages/core/tests) only (Bun test runner).
- `bun run test:cli` — [`packages/cli/tests`](packages/cli/tests) only.
- `bun run test:studio` — [`apps/studio/tests`](apps/studio/tests) (Nitro handlers and path auth helpers).

Tests import production code from `../src/...` so they exercise the same modules as the published `dist/` build (build is not required to run tests).

## VS Code / Cursor

- [extensions/envcheck-vscode](extensions/envcheck-vscode) — diagnostics and commands that run the CLI (`bun run build:vscode`, `bun run package:vscode` for a `.vsix`). See [docs/PUBLISHING.md](docs/PUBLISHING.md) §8.

## Docs

- [docs/ROADMAP.md](docs/ROADMAP.md) — phases and what is done vs missing
- [docs/CORE.md](docs/CORE.md) — how core modules work
- [docs/CLI.md](docs/CLI.md) — commands, flags, example output
- [docs/SCHEMA.md](docs/SCHEMA.md) — Zod env typing
- [docs/PUBLISHING.md](docs/PUBLISHING.md) — npm release

## License

MIT
