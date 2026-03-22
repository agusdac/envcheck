import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.js";
import {
  collectEnvSnapshots,
  exampleKeys as getExampleKeys,
  unionKeys,
} from "./envCollect.js";
import { discoverSecretScanFiles, discoverSourceFiles } from "./discoverFiles.js";
import {
  extractNuxtRuntimeConfigKeys,
  findNuxtConfigPaths,
} from "./nuxtConfig.js";
import { parseDotenvDetailed } from "./parseDotenv.js";
import { createSourceFileFromCode, scanTypeScriptLike } from "./scanTs.js";
import { scanVueFile } from "./scanVue.js";
import { scanFileForSecrets } from "./secrets/scanSecrets.js";
import {
  loadEnvSchema,
  validateEnvAgainstSchema,
} from "./schema/validateSchema.js";
import {
  filterIssuesByBaseline,
  issuesToBaselineEntries,
  loadBaseline,
  mergeBaselineFile,
  writeBaselineFile,
} from "./baseline.js";
import { appendMissingExampleKeys } from "./fixExample.js";
import type { EnvCheckConfig, Issue, Report } from "./types.js";

export interface RunCheckOptions {
  cwd: string;
  config?: EnvCheckConfig;
  configPath?: string;
  skipSecrets?: boolean;
  noGitignore?: boolean;
  fixExample?: boolean;
  /** Override config.baselinePath; omit to use config. Pass empty to skip when config has a path. */
  baselinePath?: string | null;
  /** Merge current raw issues into this file after collection (relative to cwd unless absolute). */
  updateBaselinePath?: string;
}

function summarize(issues: Issue[]): Report["summary"] {
  let errors = 0;
  let warnings = 0;
  let infos = 0;
  for (const i of issues) {
    if (i.severity === "error") errors++;
    else if (i.severity === "warning") warnings++;
    else infos++;
  }
  return { errors, warnings, infos };
}

function scanSourceFile(absPath: string, content: string): {
  keys: Set<string>;
  dynamicAccess: number;
  scanIssues: Issue[];
} {
  if (absPath.endsWith(".vue")) {
    const r = scanVueFile(absPath, content);
    return {
      keys: r.keys,
      dynamicAccess: r.dynamicAccess,
      scanIssues: r.issues,
    };
  }
  const sf = createSourceFileFromCode(absPath, content);
  const r = scanTypeScriptLike(sf, absPath);
  return {
    keys: r.keys,
    dynamicAccess: r.dynamicAccess,
    scanIssues: r.issues,
  };
}

export async function runCheck(options: RunCheckOptions): Promise<Report> {
  const cwd = path.resolve(options.cwd);
  const config =
    options.config ?? (await loadConfig(cwd, options.configPath));

  const issues: Issue[] = [];
  const referencedKeysSet = new Set<string>();
  const exampleKeysList: string[] = [];
  const envKeysSet = new Set<string>();
  const runtimeConfigKeysList: string[] = [];

  const ignoreDoc = new Set(
    config.ignoreUndocumentedKeys.map((k) => k.toUpperCase()),
  );

  for (const root of config.roots) {
    const exKeys = getExampleKeys(root, config);
    exampleKeysList.push(...exKeys);
    const exSet = new Set(exKeys);
    const rootRefs = new Set<string>();

    const snaps = collectEnvSnapshots(root, config);
    const envUnion = unionKeys(snaps);
    for (const k of envUnion) envKeysSet.add(k);

    for (const sn of snaps) {
      for (const dk of sn.duplicateKeys) {
        issues.push({
          code: "env.duplicate_key",
          severity: "warning",
          message: `Duplicate key "${dk}" in ${path.relative(root, sn.path) || "."}`,
          file: sn.path,
          key: dk,
        });
      }
      if (config.reportEmptyEnvValues) {
        for (const [k, v] of sn.values) {
          if (v === "") {
            issues.push({
              code: "env.empty_value",
              severity: "info",
              message: `Empty value for ${k}`,
              file: sn.path,
              key: k,
            });
          }
        }
      }
    }

    const examplePath = path.join(root, config.exampleFile);
    let exampleKeyLines: Map<string, number> | undefined;
    if (fs.existsSync(examplePath)) {
      const exContent = fs.readFileSync(examplePath, "utf8");
      const { duplicateKeys: exDupes, keyLines } = parseDotenvDetailed(exContent);
      exampleKeyLines = keyLines;
      for (const dk of exDupes) {
        issues.push({
          code: "env.duplicate_key",
          severity: "warning",
          message: `Duplicate key "${dk}" in ${config.exampleFile}`,
          file: examplePath,
          key: dk,
        });
      }
    }

    for (const k of exKeys) {
      if (!envUnion.has(k)) {
        issues.push({
          code: "env.missing_in_env",
          severity: "warning",
          message: `Key "${k}" in ${config.exampleFile} but not found in configured env files`,
          key: k,
        });
      }
    }
    for (const k of envUnion) {
      if (!exSet.has(k)) {
        issues.push({
          code: "env.missing_in_example",
          severity: "warning",
          message: `Key "${k}" present in env file but missing from ${config.exampleFile}`,
          key: k,
        });
      }
    }

    const sourceFiles = await discoverSourceFiles(root, config);
    let totalDynamic = 0;
    for (const file of sourceFiles) {
      let content: string;
      try {
        content = fs.readFileSync(file, "utf8");
      } catch {
        continue;
      }
      const { keys, dynamicAccess, scanIssues } = scanSourceFile(
        file,
        content,
      );
      issues.push(...scanIssues);
      totalDynamic += dynamicAccess;
      for (const k of keys) rootRefs.add(k);
    }
    if (totalDynamic > 0) {
      issues.push({
        code: "usage.dynamic_access",
        severity: "info",
        message: `Dynamic env access detected (${totalDynamic} site(s)) — keys may be incomplete`,
        meta: { count: totalDynamic, root },
      });
    }

    for (const nc of findNuxtConfigPaths(root)) {
      const rk = extractNuxtRuntimeConfigKeys(nc);
      for (const k of rk) {
        runtimeConfigKeysList.push(k);
        rootRefs.add(k);
      }
    }

    for (const k of rootRefs) referencedKeysSet.add(k);

    for (const key of rootRefs) {
      if (ignoreDoc.has(key.toUpperCase())) continue;
      if (!exSet.has(key)) {
        issues.push({
          code: "usage.undocumented",
          severity: "warning",
          message: `Key "${key}" referenced in code but missing from ${config.exampleFile}`,
          key,
        });
      }
    }

    if (config.reportUnused) {
      for (const k of exKeys) {
        if (!rootRefs.has(k)) {
          issues.push({
            code: "usage.unused",
            severity: "info",
            message: `Key "${k}" in ${config.exampleFile} but no reference found in scanned code`,
            key: k,
          });
        }
      }
    }

    if (!options.skipSecrets) {
      const secretFiles = await discoverSecretScanFiles(
        root,
        config,
        options.noGitignore ?? false,
      );
      for (const f of secretFiles) {
        issues.push(...scanFileForSecrets(f, config));
      }
    }

    const schema = await loadEnvSchema(root, config.schemaPath);
    if (schema) {
      const envRecord: Record<string, string> = {};
      const envKeySource = new Map<string, { path: string; line: number }>();
      for (const sn of snaps) {
        for (const [k, v] of sn.values) {
          if (!(k in envRecord)) {
            envRecord[k] = v;
            const line = sn.keyLines.get(k);
            if (line !== undefined) {
              envKeySource.set(k, { path: sn.path, line });
            }
          }
        }
      }
      const exampleFileLoc =
        fs.existsSync(examplePath) && exampleKeyLines
          ? { path: examplePath, keyLines: exampleKeyLines }
          : undefined;
      issues.push(
        ...validateEnvAgainstSchema(envRecord, schema, exKeys, {
          envKeySource,
          exampleFile: exampleFileLoc,
        }),
      );
    }

    if (options.fixExample) {
      const missingFromExample = [...rootRefs].filter(
        (k) => !exSet.has(k) && !ignoreDoc.has(k.toUpperCase()),
      );
      if (missingFromExample.length) {
        appendMissingExampleKeys(root, config, missingFromExample);
      }
    }
  }

  const rawIssues = issues;

  if (options.updateBaselinePath) {
    const abs = path.isAbsolute(options.updateBaselinePath)
      ? options.updateBaselinePath
      : path.join(cwd, options.updateBaselinePath);
    const prevPath = fs.existsSync(abs) ? abs : null;
    const entries = issuesToBaselineEntries(cwd, rawIssues);
    const doc = mergeBaselineFile(prevPath, cwd, entries);
    writeBaselineFile(abs, doc);
  }

  let filtered = rawIssues;
  const baselineOpt = options.baselinePath;
  const effectiveBaseline =
    baselineOpt === null
      ? undefined
      : (baselineOpt ?? config.baselinePath);
  if (effectiveBaseline) {
    const bp = path.isAbsolute(effectiveBaseline)
      ? effectiveBaseline
      : path.join(cwd, effectiveBaseline);
    if (!fs.existsSync(bp)) {
      console.warn(
        `envcheck: baseline file not found (${bp}); running without suppressions. Create it with --update-baseline or fix baselinePath in config.`,
      );
    } else {
      const set = loadBaseline(cwd, bp);
      filtered = filterIssuesByBaseline(cwd, rawIssues, set);
    }
  }

  return {
    root: cwd,
    issues: filtered,
    summary: summarize(filtered),
    referencedKeys: [...referencedKeysSet],
    exampleKeys: [...new Set(exampleKeysList)],
    envKeys: [...envKeysSet],
    runtimeConfigKeys: [...new Set(runtimeConfigKeysList)],
  };
}
