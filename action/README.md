# GitHub Action: envcheck

Composite action that runs [`@agusdac/envcheck-cli`](../packages/cli) via `npx`.

## Prerequisites

Publish `@agusdac/envcheck-cli` to npm (same version as `inputs.version`), or point `version` at a GitHub tarball once supported.

## Usage

```yaml
jobs:
  env:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: ./action
        with:
          working-directory: apps/web
          fail-on: warning
          config: envcheck.config.ts
```

Optional: set `sarif-output` to a path **relative to `working-directory`** to capture `--sarif` JSON for GitHub Code Scanning.

### SARIF upload (Code Scanning)

Example workflow: generate SARIF with the composite action, then upload it. Adjust `working-directory` / paths to match your repo.

```yaml
name: envcheck SARIF

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read
  security-events: write

jobs:
  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Run envcheck (SARIF)
        uses: ./action
        with:
          working-directory: .
          version: "0.1.0"
          fail-on: none
          sarif-output: sarif/envcheck.sarif

      - name: Upload SARIF
        uses: github/codeql-action/upload-sarif@v3
        if: always()
        with:
          sarif_file: sarif/envcheck.sarif
```

Notes:

- **`sarif-output`** is relative to **`working-directory`**. With `working-directory: .`, `sarif/envcheck.sarif` is created at the repository root. With `working-directory: apps/web`, the same value creates `apps/web/sarif/envcheck.sarif`; point **`sarif_file`** at that path from the job workspace.
- **`fail-on: none`** avoids failing the job on findings while still producing SARIF; use `error` if you want the step to fail before upload.
- **`if: always()`** on upload runs even when envcheck exits 1 (optional).
- Requires **`permissions.security-events: write`** for the default `GITHUB_TOKEN`.

### Inputs

| Input | Description |
|-------|-------------|
| `working-directory` | Subdirectory of the repo to pass as `--root` (default `.`). |
| `version` | npm version or dist-tag of `@agusdac/envcheck-cli`. |
| `config` | Config file path; relative to `working-directory` unless absolute. |
| `skip-secrets` | `true` → `--skip-secrets`. |
| `include-gitignored` | `true` → `--include-gitignored`. |
| `fail-on` | `error` \| `warning` \| `none`. |
| `sarif-output` | If set, writes `--sarif` stdout to this path under `working-directory` (parent dirs created). |

## CI summary

When `GITHUB_STEP_SUMMARY` is set (default on GitHub-hosted runners), the CLI appends a short Markdown summary of findings.

## Local / monorepo

In this repository, prefer the workflow in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml), which builds from source instead of `npx`.

Publishing packages for `npx`: [docs/PUBLISHING.md](../docs/PUBLISHING.md).
