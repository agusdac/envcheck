import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createJiti } from "jiti";
import { defaultConfig } from "./defaultConfig.js";
import type { EnvCheckConfig } from "./types.js";

export function defineConfig(
  partial: Partial<EnvCheckConfig>,
): Partial<EnvCheckConfig> {
  return partial;
}

function mergeConfig(
  base: EnvCheckConfig,
  partial: Partial<EnvCheckConfig>,
): EnvCheckConfig {
  return {
    ...base,
    ...partial,
    roots: partial.roots ?? base.roots,
    envFiles: partial.envFiles ?? base.envFiles,
    ignorePatterns: [
      ...base.ignorePatterns,
      ...(partial.ignorePatterns ?? []),
    ],
    secretAllowlist: [
      ...base.secretAllowlist,
      ...(partial.secretAllowlist ?? []),
    ],
    secretIgnorePaths: [
      ...base.secretIgnorePaths,
      ...(partial.secretIgnorePaths ?? []),
    ],
    ignoreUndocumentedKeys: [
      ...new Set([
        ...base.ignoreUndocumentedKeys,
        ...(partial.ignoreUndocumentedKeys ?? []),
      ]),
    ],
  };
}

const FAIL_ON_LEVELS = new Set(["error", "warning", "none"]);

function validateJsonConfig(
  raw: Partial<EnvCheckConfig>,
  fileLabel: string,
): void {
  if (raw.failOn != null && !FAIL_ON_LEVELS.has(raw.failOn as string)) {
    throw new Error(
      `${fileLabel}: invalid failOn (expected error, warning, or none)`,
    );
  }
  if (raw.showFixHints != null && typeof raw.showFixHints !== "boolean") {
    throw new Error(`${fileLabel}: showFixHints must be a boolean`);
  }
  if (raw.baselinePath != null && typeof raw.baselinePath !== "string") {
    throw new Error(`${fileLabel}: baselinePath must be a string`);
  }
}

function readJsonConfig(root: string): Partial<EnvCheckConfig> | null {
  const candidates = [".envcheckrc.json", ".envcheckrc"];
  for (const name of candidates) {
    const p = path.join(root, name);
    if (fs.existsSync(p)) {
      let raw: unknown;
      try {
        raw = JSON.parse(fs.readFileSync(p, "utf8"));
      } catch (e) {
        throw new Error(`${p}: invalid JSON (${String(e)})`);
      }
      const partial = raw as Partial<EnvCheckConfig>;
      validateJsonConfig(partial, p);
      return partial;
    }
  }
  return null;
}

function resolveExplicitConfigPath(
  root: string,
  explicitPath?: string,
): string | undefined {
  if (!explicitPath) return undefined;
  return path.isAbsolute(explicitPath)
    ? path.normalize(explicitPath)
    : path.resolve(root, explicitPath);
}

/** Prefer `envcheck.config.ts`; still load legacy `env-check.config.ts` if present alone. */
function defaultConfigTsPath(root: string): string {
  const next = path.join(root, "envcheck.config.ts");
  const leg = path.join(root, "env-check.config.ts");
  if (fs.existsSync(next) && fs.existsSync(leg)) {
    console.warn(
      "envcheck: both envcheck.config.ts and env-check.config.ts exist; loading envcheck.config.ts only. Remove the legacy file.",
    );
  }
  if (fs.existsSync(next)) return next;
  if (fs.existsSync(leg)) return leg;
  return next;
}

/** Prefer `envcheck.config.mjs`; still load legacy `env-check.config.mjs` if present alone. */
function defaultConfigMjsPath(root: string): string {
  const next = path.join(root, "envcheck.config.mjs");
  const leg = path.join(root, "env-check.config.mjs");
  if (fs.existsSync(next) && fs.existsSync(leg)) {
    console.warn(
      "envcheck: both envcheck.config.mjs and env-check.config.mjs exist; loading envcheck.config.mjs only. Remove the legacy file.",
    );
  }
  if (fs.existsSync(next)) return next;
  if (fs.existsSync(leg)) return leg;
  return next;
}

export async function loadConfig(
  root: string,
  explicitPath?: string,
): Promise<EnvCheckConfig> {
  let partial: Partial<EnvCheckConfig> = readJsonConfig(root) ?? {};

  const resolvedExplicit = resolveExplicitConfigPath(root, explicitPath);
  const tsPath = resolvedExplicit ?? defaultConfigTsPath(root);
  const mjsPath = defaultConfigMjsPath(root);

  if (fs.existsSync(tsPath) && fs.existsSync(mjsPath)) {
    console.warn(
      "envcheck: both envcheck.config.ts and envcheck.config.mjs exist; " +
        "they are merged in order JSON → TS → MJS. Prefer a single module.",
    );
  }

  if (fs.existsSync(tsPath)) {
    try {
      const jiti = createJiti(import.meta.url, {
        interopDefault: true,
      });
      const mod = jiti(path.resolve(tsPath)) as {
        default?: Partial<EnvCheckConfig>;
      };
      partial = { ...partial, ...(mod.default ?? mod) };
    } catch (e) {
      throw new Error(
        `Failed to load ${tsPath}: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  if (fs.existsSync(mjsPath)) {
    try {
      const mod = (await import(pathToFileURL(mjsPath).href)) as {
        default?: Partial<EnvCheckConfig>;
      };
      partial = { ...partial, ...(mod.default ?? mod) };
    } catch (e) {
      throw new Error(
        `Failed to load ${mjsPath}: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  const roots = (partial.roots ?? defaultConfig.roots).map((r) =>
    path.resolve(root, r),
  );
  const merged = mergeConfig({ ...defaultConfig, roots }, { ...partial, roots });
  if (!FAIL_ON_LEVELS.has(merged.failOn as string)) {
    throw new Error(`Invalid failOn in config: ${String(merged.failOn)}`);
  }
  return merged;
}
