# Env checker — product roadmap and phased delivery

## Product positioning

A **developer-focused toolchain** that answers: “Are my env vars consistent, safe, typed, and CI-enforced?” Primary targets: **Node**, **Vite/Vue**, **Nuxt 3/4** (`useRuntimeConfig`, `runtimeConfig`, `import.meta.env`, `process.env`, public `NUXT_PUBLIC_*` / `VITE_*` conventions).

Deliver as: **npm package + CLI** first; **GitHub Action** wrapper second; **web UI + audit history** after MVP.

---

## Architecture (high level)

```mermaid
flowchart LR
  subgraph inputs [Inputs]
    Repo[Repo files]
    EnvFiles[.env variants]
    Example[.env.example]
    Config[tool config]
  end
  subgraph core [Core engine]
    Parse[Parse and normalize keys]
    Scan[AST or regex scan]
    Rules[Rule engine]
    Schema[Schema validation]
  end
  subgraph outputs [Outputs]
    CLI[CLI report]
    SARIF[SARIF optional]
    GHA[GitHub Action]
  end
  Repo --> Scan
  EnvFiles --> Parse
  Example --> Parse
  Config --> Rules
  Parse --> Rules
  Scan --> Rules
  Schema --> Rules
  Rules --> CLI
  Rules --> SARIF
  Rules --> GHA
```

### Suggested repo layout

- `packages/cli` — CLI entry, formatting, exit codes
- `packages/core` — parsers, scanners, rule runners, shared types
- `packages/nuxt` — optional Nuxt-specific heuristics (merged into core rules for now)
- `apps/studio` — local Nuxt studio (`envcheck ui`); post-MVP hosted UI TBD
- `action/` — GitHub Action that runs the CLI

### Technical choices

- **Language:** TypeScript, Node LTS; **package manager:** Bun.
- **Scanning:** TypeScript AST via `ts-morph`; Vue SFCs via `@vue/compiler-sfc`; regex fallbacks for `import.meta.env.*`.
- **Secrets:** Curated regex rules (20–30+ types) + entropy heuristic + configurable allowlists.
- **Config:** `envcheck.config.ts` or `.envcheckrc.json` for ignores, severity, roots, monorepos.

---

## Phases

### Phase 0 — Foundation

- Monorepo scaffold, versioning, MIT license.
- Exit codes: `0` clean, `1` violations, `2` misconfiguration.
- Documentation: this file + [README](../README.md).

### Phase 1 — MVP: drift + usage scan

1. **`.env.example` ↔ `.env`** — configurable `.env*` files; missing keys, duplicates, optional empty-value rule.
2. **Code usages** — `process.env`, `import.meta.env`, Nuxt `useRuntimeConfig()` / `runtimeConfig` in `nuxt.config`, `const cfg = useRuntimeConfig()` member access.
3. **Used but not documented** — keys in code absent from `.env.example` (severity configurable).
4. **CLI** — grouped human output, `--json`, stable exit codes.

### Phase 2 — Security: exposed secrets

- Git-aware file set (respect `.gitignore`; `--no-gitignore` override).
- Pattern database + entropy heuristic + path/pattern allowlists.

### Phase 3 — Unused env variables

- Keys in `.env.example` (optional `.env`) not referenced in code; `runtimeConfig` in `nuxt.config` counts as defined/used.
- Dynamic access (`process.env[x]`) flagged as uncertain; optional baseline / inline annotations.

### Phase 4 — Schema: types + enums

- Zod-based `env.schema.ts` (or config path): `string`, `number`, `boolean`, enums; optional/required/defaults.
- Validate `.env` values; optional `.env.example` generation/verification (`--fix-example`).

### Phase 5 — CI: GitHub Action

- Composite/action running CLI; inputs: `working-directory`, `fail-on`, `config-path`.
- Job summary markdown; optional SARIF for secret findings.

### Phase 6 — Post-MVP: web + history

- Local **web** app: paste/upload CLI `--json` report, browse issues.
- **History:** client-side snapshots (export/import) — foundation for future hosted audit.

---

## Extra features (prioritized)

| Feature | Phase |
|--------|--------|
| Monorepo / multiple roots | 1 |
| Nuxt `runtimeConfig` ↔ code | 1–3 |
| `.env.*` precedence | 1 |
| Baseline / suppressions | 2–3 |
| Pre-commit / lint-staged examples | 1–2 |
| `--fix` for `.env.example` | 4 |
| SARIF | 5 |
| VS Code extension | 6+ |

---

## Success metrics

- **Phase 1:** Nuxt 4 sample repo &lt; ~10s; clear drift + undocumented report.
- **Phase 2:** Known test secrets caught; tunable false positives.
- **Phase 4:** Schema validates types; CI can fail on invalid/missing required.
- **Phase 5:** Action documented and reproducible on PRs.

---

## Release process

Mechanical steps (build order, replacing `workspace:*`, publish order, tarball checks) live in **[PUBLISHING.md](./PUBLISHING.md)** — that file is the source of truth.

**Versioning:** bump **lockstep semver** across **`@agusdac/envcheck-core`**, **`@agusdac/envcheck-cli`**, and **`@agusdac/envcheck-studio`** for each public release unless you intentionally decouple (not recommended for this repo).

**Pre-release checklist (maintainer):**

1. `bun install`
2. `bun run build` (core + CLI `dist/`)
3. `bun run build:studio` (Nitro `.output/`; required for `envcheck ui` when not using `nuxt dev` in the studio package)
4. `bun run test:all`
5. `bun run verify:consumer`
6. `npm pack -w packages/core --dry-run` (and cli / studio) to inspect tarballs

**After publish:** smoke `npx @agusdac/envcheck-cli@<version>`, and pin the GitHub Action to the new version when ready (see [action/README.md](../action/README.md)).

**Automation (optional later):** [Changesets](https://github.com/changesets/changesets) or [release-please](https://github.com/googleapis/release-please) for versions, changelogs, and tags — see PUBLISHING §8.

---

## Near-term priorities

| Item | Notes |
|------|--------|
| Monorepo **cwd** vs project root | Documented in README; [`fixtures/sample-app`](../fixtures/sample-app) is a workspace package—run `cd fixtures/sample-app && bun run check` / `ui` so cwd stays the app. From repo root use `-C`, `--root`, or **`ENV_CHECK_START_DIR`**. |
| Studio production build | After changing [apps/studio/nuxt.config.ts](../apps/studio/nuxt.config.ts) (e.g. Rollup external for `@agusdac/envcheck-core`), always **`bun run build:studio`** before relying on the built server. |
| Secret / rule coverage | Expand patterns and docs over time; keep false-positive guidance in [SECRETS.md](./SECRETS.md). |

---

## Gaps vs vision (not started or partial)

| Gap | Notes |
|-----|--------|
| Hosted audit UI | OAuth, accounts, server-side history — Phase 6 “hosted” slice. |
| VS Code extension | [`extensions/envcheck-vscode`](../extensions/envcheck-vscode): diagnostics + output channel + save debounce + quick open `env.schema.ts` / `.env.example`. Marketplace/Open VSX publish optional. |
| PR comment bot | Surface findings on pull requests (separate from the composite Action). |
| Published **studio** deploy story | Tarball includes `.output`; runtime still needs **`@agusdac/envcheck-core`** resolvable next to the server (see studio `package.json` and Nitro externals). Document “full install” vs “output-only” constraints when publishing. |
| `envcheck check --each-workspace` (or similar) | Multi-package monorepo UX; design TBD (config-driven vs convention). |

---

## Ideas backlog (prioritized, not committed)

- Changesets + GitHub Releases for repeatable shipping.
- More secret patterns and tuning guides (team-specific allowlists).
- Deeper monorepo CLI ergonomics beyond `-C` / `ENV_CHECK_START_DIR` (e.g. discover workspace packages with markers).
- Optional shell/`PWD` integration only if env-based overrides prove insufficient.

---

## Current implementation status

| Phase | Scope | Status |
|-------|--------|--------|
| 0 | Monorepo, MIT, exit codes, docs | Done |
| 1 | `.env` / `.env.example` drift, TS/Vue/Nuxt usage scan, undocumented keys, CLI `--json`, project root auto-detect | Done |
| 2 | Secret patterns + entropy, gitignore / tracked files, allowlists | Done (expand patterns over time) |
| 3 | Unused keys, dynamic access info, `// envcheck: used` (legacy `// env-check: used`), baseline suppressions | Done |
| 4 | Zod `env.schema.ts`, `--fix-example` | Done |
| 5 | Composite GitHub Action, job summary, SARIF helper | Done (`npx` needs npm publish) |
| 6 | Local studio (`envcheck ui`) + JSON import; optional localStorage-style flows | Done (minimal); hosted OAuth / DB history | Not started |

**Extras**

| Extra | Status |
|-------|--------|
| Monorepo `roots` in config | Done |
| `envcheck init` (scaffold config) | Done |
| Pre-commit / lint-staged examples | Docs only (see README) |
| Baseline / suppressions file | Done (`.envcheck-baseline.json`, `baselinePath`, CLI flags — see [BASELINE.md](./BASELINE.md)) |
| PR comments bot | Not implemented |
| VS Code extension | Done (VSIX in-repo; marketplace TBD) |

Technical references: [CORE.md](./CORE.md), [CLI.md](./CLI.md), [SCHEMA.md](./SCHEMA.md), [PUBLISHING.md](./PUBLISHING.md), [BASELINE.md](./BASELINE.md). App entry: [README](../README.md).
