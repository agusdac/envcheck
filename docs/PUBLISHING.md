# Publishing `@envcheck/*` to npm

This monorepo ships three publishable packages:

- [`@agusdac/envcheck-core`](../packages/core/package.json)
- [`@agusdac/envcheck-cli`](../packages/cli/package.json)
- [`@agusdac/envcheck-studio`](../apps/studio/package.json) — Nuxt output in `.output/` (build before pack)

The root package is **private** and is not published.

## 1. Build

From the repository root:

```bash
bun install
bun run build
bun run build:studio
```

This compiles TypeScript in `packages/core` and `packages/cli` to each package’s `dist/` folder, and builds the studio into `apps/studio/.output/` (required for `envcheck ui` when users do not run `bun run dev` locally).

## 2. Versioning

Bump **all publishable** packages to the same semver (recommended lockstep), e.g. `0.1.0` → `0.2.0`:

- [`packages/core/package.json`](../packages/core/package.json) — `"version"`
- [`packages/cli/package.json`](../packages/cli/package.json) — `"version"`
- [`apps/studio/package.json`](../apps/studio/package.json) — `"version"`

Commit the version bumps (and changelog if you maintain one).

## 3. Replace `workspace:*` before publish

The CLI depends on core and studio via:

```json
"@agusdac/envcheck-core": "workspace:*",
"@agusdac/envcheck-studio": "workspace:*"
```

**npm does not accept `workspace:*` in published packages.** Before publishing, set those dependencies to the **exact versions** you are about to publish, for example:

```json
"@agusdac/envcheck-core": "0.2.0",
"@agusdac/envcheck-studio": "0.2.0"
```

Match these strings to the `version` fields in `packages/core/package.json` and `apps/studio/package.json`.

Ensure `apps/studio/package.json` lists something like `"files": [".output", "package.json"]` so the Nitro build is inside the tarball.

After publishing, you can restore `workspace:*` for local development (or keep the semver range if you prefer not to use workspaces in the source tree—team choice).

## 4. Publish order

1. **Publish `@agusdac/envcheck-core` first** (CLI and studio depend on it).
2. Publish **`@agusdac/envcheck-studio`** (CLI depends on it for `envcheck ui`).
3. Then publish **`@agusdac/envcheck-cli`**.

## 5. Commands

Using npm workspaces from the repo root:

```bash
npm publish -w packages/core --access public
npm publish -w apps/studio --access public
npm publish -w packages/cli --access public
```

Or publish from each directory:

```bash
cd packages/core && npm publish --access public
cd ../cli && npm publish --access public
```

Use `bun publish` only if you intentionally use Bun’s publish flow; the steps above are the common npm path.

## 6. Prepublish checks

- Dry-run pack to inspect tarball contents:

  ```bash
  npm pack -w packages/core --dry-run
  npm pack -w apps/studio --dry-run
  npm pack -w packages/cli --dry-run
  ```

- Confirm each package’s `package.json` has:
  - `"files"` or sensible defaults so `dist/` is included
  - `"exports"` / `"types"` pointing at built `.d.ts`
- CLI: `"bin"` must point at the built file (e.g. `./dist/index.js`) with a `#!/usr/bin/env node` shebang in source.

### Minimal consumer install smoke

The repo includes [`fixtures/npm-consumer`](../fixtures/npm-consumer): a workspace package that depends on `@agusdac/envcheck-cli` via `workspace:*` and runs `envcheck check`. From the monorepo root:

```bash
bun run verify:consumer
```

That validates the linked CLI **after `build`**. It does not replace publishing checks.

After publishing, use a **separate** empty directory (not this monorepo) with `package.json` containing only `"@agusdac/envcheck-cli": "0.x.x"`, then `npm install` / `npx envcheck --version`, or install from a tarball:

```bash
npm pack packages/cli --pack-destination /tmp
cd fixtures/npm-consumer
npm install /tmp/envcheck-cli-<version>.tgz
npm run smoke
```

## 7. GitHub Action consumers

The composite action in [`action/action.yml`](../action/action.yml) runs `npx @agusdac/envcheck-cli@<version>`. That **only works after** the matching version is published to npm. See also [`action/README.md`](../action/README.md).

## 8. VS Code / Cursor extension (VSIX)

The editor extension lives in [`extensions/envcheck-vscode`](../extensions/envcheck-vscode). It shells out to the same CLI as the terminal; keep its **display version** aligned with the CLI when you cut releases.

From the repo root (after `bun run build` so `packages/cli/dist/index.js` exists for local dev resolution):

```bash
bun run build:vscode
bun run package:vscode
```

This writes `extensions/envcheck-vscode/envcheck-vscode-<version>.vsix`. Install via **Extensions: Install from VSIX…** in VS Code or Cursor.

Publishing to the [Visual Studio Marketplace](https://marketplace.visualstudio.com/vscode) or [Open VSX](https://open-vsx.org/) is separate from npm: use [`@vscode/vsce`](https://github.com/microsoft/vscode-vsce) (`vsce publish`) with your publisher account. See the extension [README](../extensions/envcheck-vscode/README.md) for F5 development and requirements.

## 9. Optional automation (later)

Consider [Changesets](https://github.com/changesets/changesets) or [release-please](https://github.com/googleapis/release-please) to automate version bumps, changelogs, and tags.
