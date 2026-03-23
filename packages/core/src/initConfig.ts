import fs from "node:fs";
import { defaultConfig } from "./defaultConfig.js";

/** Not loaded as runtime env in typical tooling — exclude from `envFiles`. */
const EXAMPLE_LIKE = new Set([
  ".env.example",
  ".env.sample",
  ".env.template",
  ".env.dist",
]);

/**
 * Lists `.env*` filenames in `root` (non-recursive). Skips example templates and backup names.
 */
export function discoverEnvFilenamesAtRoot(root: string): string[] {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) return [];
  const names = fs.readdirSync(root);
  return names
    .filter(
      (n) =>
        !EXAMPLE_LIKE.has(n) &&
        (n === ".env" ||
          (n.startsWith(".env.") &&
            !n.endsWith("~") &&
            !n.endsWith(".bak") &&
            !n.endsWith(".tmp"))),
    )
    .sort();
}

function uniqueSorted(list: string[]): string[] {
  return [...new Set(list)].sort();
}

export interface InitConfigFileOptions {
  envFiles: string[];
}

/**
 * Source for `envcheck.config.ts` with scanned `envFiles` plus sensible defaults.
 */
export function buildEnvCheckConfigTs(options: InitConfigFileOptions): string {
  const envFiles = uniqueSorted([
    ...options.envFiles,
    ...defaultConfig.envFiles,
  ]);
  const envLines = envFiles.map((f) => `    "${f}",`).join("\n");
  const ignore = defaultConfig.ignorePatterns.map((p) => `    "${p}",`).join("\n");
  const ignoreKeys = defaultConfig.ignoreUndocumentedKeys
    .map((k) => `"${k}"`)
    .join(", ");

  return `import { defineConfig, type EnvCheckConfig } from "@agusdac/envcheck-core";

export default defineConfig({
  roots: ["."],
  envFiles: [
${envLines}
  ],
  exampleFile: "${defaultConfig.exampleFile}",
  ignorePatterns: [
${ignore}
  ],
  secretAllowlist: [],
  secretIgnorePaths: [],
  failOn: "${defaultConfig.failOn}",
  ignoreUndocumentedKeys: [${ignoreKeys}],
  reportUnused: ${defaultConfig.reportUnused},
  reportEmptyEnvValues: ${defaultConfig.reportEmptyEnvValues},
  preferGitTrackedFiles: ${defaultConfig.preferGitTrackedFiles},
  showFixHints: ${defaultConfig.showFixHints},
  // baselinePath: ".envcheck-baseline.json",
  // schemaPath: "./env.schema.ts",
  // configPath: "./envcheck.config.ts",
} satisfies Partial<EnvCheckConfig>);
`;
}
