import fs from "node:fs";
import path from "node:path";
import type { EnvCheckConfig, Issue } from "../types.js";
import { SECRET_PATTERNS, findEntropyCandidates } from "./patterns.js";

function matchesAllowlist(line: string, config: EnvCheckConfig): boolean {
  for (const rule of config.secretAllowlist) {
    if (typeof rule === "string") {
      if (line.includes(rule)) return true;
    } else if (rule.test(line)) return true;
  }
  return false;
}

const SKIP_ENTROPY_NAMES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
]);

export function scanFileForSecrets(
  absPath: string,
  config: EnvCheckConfig,
): Issue[] {
  const issues: Issue[] = [];
  let content: string;
  try {
    content = fs.readFileSync(absPath, "utf8");
  } catch {
    return issues;
  }
  const lines = content.split(/\r?\n/);
  const base = path.basename(absPath);
  const skipEntropy = SKIP_ENTROPY_NAMES.has(base);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (matchesAllowlist(line, config)) continue;

    let hadPatternHit = false;
    for (const { id, regex } of SECRET_PATTERNS) {
      const r = new RegExp(regex.source, regex.flags);
      let m: RegExpExecArray | null;
      while ((m = r.exec(line)) !== null) {
        hadPatternHit = true;
        issues.push({
          code: "secret.exposed",
          severity: "error",
          message: `Possible secret (${id})`,
          file: absPath,
          line: i + 1,
          column: m.index + 1,
          meta: { ruleId: id },
        });
      }
    }

    if (!skipEntropy && !hadPatternHit) {
      const ents = findEntropyCandidates(line);
      if (ents.length > 0) {
        const hit = ents[0]!;
        issues.push({
          code: "secret.exposed",
          severity: "warning",
          message: `High-entropy string (possible secret)`,
          file: absPath,
          line: i + 1,
          column: hit.start + 1,
          meta: { ruleId: "entropy", sample: hit.sample },
        });
      }
    }
  }

  return issues;
}
