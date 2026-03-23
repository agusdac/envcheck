# Contributing

## Prerequisites

- [Bun](https://bun.sh/) (see root `packageManager` in `package.json`)

## Setup

```bash
bun install
bun run build
```

## Checks

| Command | Purpose |
|--------|---------|
| `bun run typecheck` | TypeScript for `packages/core`, `packages/cli`, and `apps/studio` |
| `bun run test` | All package test suites |
| `bun run build` | Emit `dist/` for core and CLI |
| `bun run build:studio` | Production build of [`apps/studio`](../apps/studio) (Nuxt → `.output/`; used by `envcheck ui` when present) |
| `bun run verify:consumer` | Build + install [`fixtures/npm-consumer`](../fixtures/npm-consumer) and run `envcheck` (publish smoke) |

## Layout

| Path | Package |
|------|---------|
| `packages/core` | `@agusdac/envcheck-core` — parsers, scanners, `runCheck`, SARIF |
| `packages/cli` | `@agusdac/envcheck-cli` — Commander CLI |
| `apps/studio` | `@agusdac/envcheck-studio` — Nuxt 4 studio (`envcheck ui`) |
| `apps/web` | Static report viewer (Vite) |
| `extensions/envcheck-vscode` | VS Code / Cursor extension (`bun run build:vscode`, `bun run package:vscode`) |
| `action/` | Composite GitHub Action |
| `fixtures/sample-app` | Smoke-test fixture |

## Tests and git

Some tests run `git init` / `git commit` under a system temp directory (e.g. `discoverGit.test.ts`). They require a normal environment where git can create `.git/hooks` (some sandboxes block this). GitHub Actions `windows-latest` / `ubuntu-latest` are fine.

## Pull requests

- Keep changes focused; match existing style and naming.
- Run `bun run typecheck` and `bun run test` before pushing.
- Update `CHANGELOG.md` under **Unreleased** when behavior visible to users changes.
