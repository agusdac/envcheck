# envcheck VS Code / Cursor extension

Runs the [envcheck](https://www.npmjs.com/package/@agusdac/envcheck-cli) CLI and shows results in the **Problems** panel (diagnostics) and the **Envcheck** output channel—aligned with how issues are grouped in the envcheck studio.

## Features

- **Envcheck: Run check** — resolve project root (same markers as the CLI), run `envcheck check --json`, publish diagnostics.
- **Envcheck: Run check (workspace folder)** — all workspace roots in a multi-root setup.
- **On save** — debounced re-check when you save `.env*` files (configurable).
- **Quick fixes** — open `env.schema.ts` or `.env.example` for relevant issue codes.

## Requirements

Install the CLI globally or in the project (`@agusdac/envcheck-cli`), **or** open the envcheck monorepo so the extension can run `packages/cli/dist/index.js` via Node (after `bun run build`).

Configure **`envcheck.executable`** if the CLI is not on `PATH` (e.g. absolute path to `dist/index.js`).

## Development

From the monorepo root:

```bash
bun install
bun run build
bun run build:vscode
```

Press F5 in VS Code with `extensions/envcheck-vscode` open, or:

```bash
code --extensionDevelopmentPath=extensions/envcheck-vscode /path/to/a/project
```

## Packaging

```bash
bun run package:vscode
```

Produces `extensions/envcheck-vscode/envcheck-vscode-0.1.0.vsix`. Install via **Extensions: Install from VSIX…** (VS Code or Cursor).

## Cursor

Cursor installs VSIX and Marketplace extensions the same way as VS Code; no separate extension format is required.
