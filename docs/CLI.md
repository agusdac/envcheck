# CLI reference (`envcheck`)

Entry: [`packages/cli/src/index.ts`](../packages/cli/src/index.ts). Subcommands use **Commander**; **`check` is the default** when you omit a subcommand.

Global options on the program: **version** (`-V`, `--version`), **help** (`-h`, `--help`).

**Environment (detection base for auto-detect and relative `--root`):**

| Variable | Role |
|----------|------|
| `ENV_CHECK_START_DIR` | If set (and the path exists), used **after** `-C` is applied and **before** `INIT_CWD` / `process.cwd()`. Handy for IDE/CI when cwd stays at a monorepo root. Invalid path → exit **2**. |
| `INIT_CWD` | If set and the path exists, used when `ENV_CHECK_START_DIR` is unset (npm and some runners). |

## `envcheck` / `envcheck check`

Run drift, usage, secret, and schema checks.

| Option | Description |
|--------|-------------|
| `-C, --chdir <dir>` | Directory to start **project root detection** from (resolved from `process.cwd()`). **Relative `--root`** is also resolved from this directory. **Omit** to use `ENV_CHECK_START_DIR`, then `INIT_CWD`, then `process.cwd()` (see table above). |
| `-r, --root <dir>` | Project root. **Relative paths** resolve from the detection base (`-C` / `ENV_CHECK_START_DIR` / `INIT_CWD` / cwd); if missing, ancestors are tried (see README). **Omit** to auto-detect (markers: `package.json`, `nuxt.config.*`, `.env.example`). |
| `-c, --config <file>` | Path to `envcheck.config.ts` (optional). **Relative paths** are resolved from **project root** (`--root`), not `cwd`. |
| `--json` | Print full `Report` JSON to stdout (no styled summary). |
| `--sarif` | Print SARIF 2.1.0 JSON for secret findings only. |
| `--skip-secrets` | Disable secret pattern + entropy scan. |
| `--include-gitignored` | Secret scan includes paths ignored by `.gitignore`. |
| `--fix-example` | Append missing referenced keys to `.env.example` with empty values. |
| `--baseline [file]` | Load [baseline suppressions](./BASELINE.md). If the flag is present without a path, defaults to `.envcheck-baseline.json`. |
| `--no-baseline` | Do not load `baselinePath` from config. |
| `--update-baseline <file>` | Merge current raw findings into that JSON file (see [BASELINE.md](./BASELINE.md)). |
| `--fail-on <level>` | **Omit** to use `failOn` from merged config (default after merge: `error`). `error`: exit 1 if any error-severity issue. `warning`: exit 1 if errors **or** warnings. `none`: exit 0 for findings (still exit 2 on misconfig). |
| `--vscode-problems` | After the human report, print **tab-separated** rows (`path`, `line`, `column`, `severity`, `code`, `message`) for issues that have a file and line—useful for VS Code / Cursor **problem matchers** (see `fixtures/sample-app/.vscode/tasks.json`). Ignored with `--json` / `--sarif`. |

**Exit codes**

- `0` — success per `--fail-on`.
- `1` — violations per `--fail-on`.
- `2` — misconfiguration (no project root, bad `--fail-on`, config load failure, etc.).

**Human output (default)** — styled with colors and symbols (terminals that support it):

- Header line: `✓ envcheck v… — N errors · M warnings · K infos` (counts colorized).
- Each issue group: `▸ <issue.code>` in cyan.
- Each line: `✖` / `⚠` / `ℹ` + optional `[KEY]` + message + relative path:line.

After the grouped issues, the CLI can print **How to fix (so the next run can pass)** with short, actionable text per issue **code** that appeared (e.g. rotate secrets, update `.env` / `.env.example`, adjust `env.schema.ts`, use `--fix-example`, or tune `envcheck` config). It also reminds you that **exit code 1** follows your `--fail-on` threshold. This block is **on by default**; set **`showFixHints: false`** in `envcheck` config to hide it (human output only; `--json` / `--sarif` never include it).

Example (illustrative):

```text
✓ envcheck v0.1.0 — 1 errors · 3 warnings · 0 infos

▸ secret.exposed
  ✖ Possible secret (jwt) · fixtures/sample-app/app.vue:4

▸ usage.undocumented
  ⚠ [API_URL] Key "API_URL" referenced in code but missing from .env.example · src/app.ts:2

▸ How to fix (so the next run can pass)
  Exit code 1 means findings matched your --fail-on threshold. ...

  secret.exposed
    Remove the secret from source control, rotate/revoke it, ...
```

With `--json`, stdout is only the structured report (no icons).

When `GITHUB_STEP_SUMMARY` is set (GitHub Actions), a short Markdown summary is **appended** to that file.

## `envcheck init`

Scaffold `envcheck.config.ts` at the project root.

| Option | Description |
|--------|-------------|
| `-C, --chdir <dir>` | Same as `check`. |
| `-r, --root <dir>` | Same as `check` (auto-detect if omitted). |
| `--force` | Overwrite an existing `envcheck.config.ts`. |

Behavior:

1. Resolves project root.
2. Lists **root-level** `.env*` files (excludes `.env.example`, `.env.sample`, etc.).
3. Merges those names with built-in defaults and writes a file that calls `defineConfig` from `@agusdac/envcheck-core`.

You should add `@agusdac/envcheck-core` as a **devDependency** in the target project so TypeScript and editors resolve the import.

## `envcheck ui` / `envcheck studio`

Start the **envcheck studio** (Nuxt 4 + Nitro) against a project: edit env files in the browser, run checks, or import JSON reports.

| Option | Description |
|--------|-------------|
| `-C, --chdir <dir>` | Same as `check`. |
| `-r, --root <dir>` | Same as `check` (auto-detect if omitted). **From a monorepo root, use `-C path/to/app` or `--root`.** |
| `-c, --config <file>` | Same as `check`; forwarded to the studio server for `loadConfig`. |
| `-p, --port <n>` | Port (default **8787**). Server listens on **127.0.0.1** only. |
| `--no-open` | Do not open the default browser; the URL (with token) is printed. |

**Security:** The studio is meant for **local development**. API routes require the token injected by the CLI. Saving from the UI writes to disk under the resolved project root, only for paths allowed by your envcheck config (`envFiles`, `exampleFile`).

**Implementation note:** The CLI spawns `@agusdac/envcheck-studio`. If `apps/studio/.output/server/index.mjs` exists (after `bun run build:studio`), that build is used; otherwise `bun run dev` is used in the studio package.

## `.envcheckrc.json` schema

For IDE validation, use [`envcheckrc.schema.json`](./envcheckrc.schema.json) via `"$schema"` in your JSON file (see [README](../README.md) configuration section).

## Examples

```bash
# From repo root (this monorepo)
bun run envcheck -- --root fixtures/sample-app --skip-secrets

# Studio: detect app root from fixture path while cwd stays at repo root
bun run envcheck -- ui -C fixtures/sample-app --no-open

# Explicit default command
bun run envcheck -- check --root fixtures/sample-app

# Auto-detect root from cwd
cd my-app && npx @agusdac/envcheck-cli check

# Create config
npx @agusdac/envcheck-cli init
```
