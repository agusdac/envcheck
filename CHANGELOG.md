# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **VS Code / Cursor extension** ([`extensions/envcheck-vscode`](extensions/envcheck-vscode)): run check from the editor, Problems panel diagnostics, grouped **Envcheck** output, debounced on-save for `.env*`, quick fixes to open `env.schema.ts` / `.env.example`. Package with `bun run package:vscode`.
- **`envcheck ui` / `envcheck studio`:** local Nuxt 4 studio (`@agusdac/envcheck-studio`) with env / `.env.example` editors, in-browser check, JSON import, theme toggle; CLI spawns studio with token auth and 127.0.0.1 binding.
- **`@agusdac/envcheck-core`:** `FIX_HINTS`, `ISSUE_DISPLAY_ORDER`, `writeDotenvFileFromEntries` / `formatDotenvValue`, and public exports for `collectEnvSnapshots`, `readExampleMap`, `exampleKeys`, `unionKeys`, `EnvFileSnapshot`.
- Baseline suppressions via `.envcheck-baseline.json`, `baselinePath` in config, and CLI flags `--baseline`, `--no-baseline`, `--update-baseline`.
- GitHub Action inputs: `config`, `include-gitignored`, `sarif-output`.
- CI matrix on Ubuntu and Windows; separate job to build `apps/web`.
- `CONTRIBUTING.md`, `docs/BASELINE.md`, `docs/SECRETS.md`, Dependabot for npm.
- `docs/envcheckrc.schema.json` for `.envcheckrc.json` editor validation; SARIF + Code Scanning workflow example in `action/README.md`; `fixtures/npm-consumer` and `bun run verify:consumer` for install smoke tests.

### Changed

- **Branding:** CLI command and npm scope are **`envcheck`** / **`@envcheck/*`** (was `env-check` / `@env-check/*`). Default config files are **`envcheck.config.ts`** / **`.mjs`**; legacy **`env-check.config.*`** still loads when the new names are absent.
- SARIF driver `rules` now lists every regex pattern id plus `entropy`, matching `meta.ruleId` on findings.

## [0.1.0] — 2025-03-21

### Added

- Initial `@agusdac/envcheck-core` and `@agusdac/envcheck-cli`: env drift, usage scan (TS/Vue/Nuxt), secrets, Zod schema, SARIF, composite GitHub Action, local web report viewer.
