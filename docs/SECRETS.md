# Secret detection — adding patterns and SARIF

## Where rules live

- **Regex patterns**: [`packages/core/src/secrets/patterns.ts`](../packages/core/src/secrets/patterns.ts) — `SECRET_PATTERNS` array. Each entry has a stable **`id`** (snake_case) and a **`RegExp`**.
- **Scan loop**: [`packages/core/src/secrets/scanSecrets.ts`](../packages/core/src/secrets/scanSecrets.ts) — sets `meta.ruleId` to the pattern `id`, or **`entropy`** for high-entropy heuristics.
- **SARIF**: [`packages/core/src/sarif.ts`](../packages/core/src/sarif.ts) — driver `rules` are generated from `SECRET_PATTERNS` plus a rule for **`entropy`**, so `ruleId` on each result should always match a declared rule.

## Adding a new pattern

1. Add `{ id: "my_service", regex: /.../g }` to `SECRET_PATTERNS` (use `g` when you need every match on a line).
2. Add a **regression test** in [`packages/core/tests/secrets.test.ts`](../packages/core/tests/secrets.test.ts) or a small fixture string that must / must not match.
3. Run `bun run test:core` and `bun run build`.
4. If the id is user-facing, mention it in the changelog under **Unreleased**.

## False positives

- Prefer **`secretAllowlist`** (string or `RegExp`) in config for line-level allowlisting.
- For accepted risk in repo history, use a **baseline** file (see [BASELINE.md](./BASELINE.md)).

## SARIF and GitHub Code Scanning

Upload the CLI’s `--sarif` output in a workflow step. Each secret result references **`ruleId`** (`jwt`, `entropy`, etc.); the SARIF `tool.driver.rules` array includes every pattern id so validators stay consistent.
