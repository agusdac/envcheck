# Baseline suppressions

Use a baseline file to **hide known findings** from reports and exit codes while you fix them incrementally (similar to ESLint ignore baselines).

## File format

Default filename: **`.envcheck-baseline.json`** at the project root (same directory as `--root`).

```json
{
  "version": 1,
  "suppress": [
    {
      "code": "secret.exposed",
      "file": "src/legacy.ts",
      "line": 12,
      "column": 5,
      "key": "",
      "reason": "tracked; remove in Q2"
    }
  ]
}
```

- **`file`**: Path relative to project root, forward slashes.
- **`line` / `column`**: 0 means “unspecified” for matching; prefer real values from a `--json` report.
- **`key`**: Env key when the issue has one; otherwise `""`.
- **`reason`**: Optional; for humans only.

Matching is exact on `(code, file, line, column, key)` after normalizing paths.

## Config

In `envcheck.config.ts` or `.envcheckrc.json`:

```json
{ "baselinePath": ".envcheck-baseline.json" }
```

## CLI

| Flag | Effect |
|------|--------|
| `--baseline [file]` | Load suppressions (default file: `.envcheck-baseline.json` if the flag is given without a path). |
| `--no-baseline` | Ignore `baselinePath` from config. |
| `--update-baseline <file>` | Merge **current** raw findings into the JSON file (creates or updates). Run once, then trim or edit entries. |

Example workflow:

```bash
envcheck check --update-baseline .envcheck-baseline.json
# edit file, remove false positives
envcheck check --baseline .envcheck-baseline.json
```

API: `runCheck({ baselinePath, updateBaselinePath, ... })` — see `@agusdac/envcheck-core`.
