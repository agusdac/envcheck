# Minimal npm consumer (publish smoke test)

Installs `@agusdac/envcheck-cli` like a downstream app and runs `envcheck`.

This package is a **workspace member** of the monorepo (`workspace:*` → `@agusdac/envcheck-cli`) so `bun install` at the repo root links the built CLI without publishing.

## Local (monorepo workspace)

From the **repository root**:

```bash
bun run verify:consumer
```

(`build` + root `bun install` + `envcheck` in this fixture.)

## After publishing to npm

Replace `dependencies` with a semver range and install from the registry:

```json
"@agusdac/envcheck-cli": "0.2.0"
```

```bash
npm install
npm run smoke
```

## Tarball dry-run (optional)

```bash
bun run build
npm pack packages/cli --pack-destination /tmp
cd fixtures/npm-consumer
npm install /tmp/envcheck-cli-0.x.x.tgz
npm run smoke
```

See [docs/PUBLISHING.md](../../docs/PUBLISHING.md).
