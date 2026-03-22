import fs from "node:fs";
import path from "node:path";
import type { Issue, IssueCode } from "./types.js";

const BASELINE_VERSION = 1;

export interface BaselineEntry {
  code: IssueCode;
  /** Path relative to project root (posix, no leading ./) */
  file: string;
  line: number;
  column: number;
  key: string;
  /** Optional note for humans */
  reason?: string;
}

export interface BaselineFile {
  version: number;
  suppress: BaselineEntry[];
}

/** Stable matching key for an issue relative to project root. */
export function baselineKeyForIssue(projectRoot: string, issue: Issue): string {
  const filePart = issue.file
    ? path
        .relative(projectRoot, path.resolve(issue.file))
        .split(path.sep)
        .join("/")
    : "";
  const line = issue.line ?? 0;
  const col = issue.column ?? 0;
  const key = issue.key ?? "";
  return `${issue.code}|${filePart}|${line}|${col}|${key}`;
}

export function parseBaselineFile(
  raw: string,
  label: string,
): BaselineFile {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new Error(`${label}: invalid JSON (${String(e)})`);
  }
  if (!data || typeof data !== "object") {
    throw new Error(`${label}: expected an object`);
  }
  const o = data as Record<string, unknown>;
  const version = o.version;
  if (version !== BASELINE_VERSION) {
    throw new Error(
      `${label}: unsupported baseline version (expected ${BASELINE_VERSION})`,
    );
  }
  const suppress = o.suppress;
  if (!Array.isArray(suppress)) {
    throw new Error(`${label}: missing "suppress" array`);
  }
  const entries: BaselineEntry[] = [];
  for (let i = 0; i < suppress.length; i++) {
    const row = suppress[i];
    if (!row || typeof row !== "object") {
      throw new Error(`${label}: suppress[${i}] must be an object`);
    }
    const r = row as Record<string, unknown>;
    if (typeof r.code !== "string") {
      throw new Error(`${label}: suppress[${i}].code required`);
    }
    if (typeof r.file !== "string") {
      throw new Error(`${label}: suppress[${i}].file required`);
    }
    entries.push({
      code: r.code as IssueCode,
      file: r.file,
      line: typeof r.line === "number" ? r.line : 0,
      column: typeof r.column === "number" ? r.column : 0,
      key: typeof r.key === "string" ? r.key : "",
      reason: typeof r.reason === "string" ? r.reason : undefined,
    });
  }
  return { version: BASELINE_VERSION, suppress: entries };
}

export function loadBaseline(
  projectRoot: string,
  baselinePath: string,
): Set<string> {
  const abs = path.isAbsolute(baselinePath)
    ? baselinePath
    : path.join(projectRoot, baselinePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Baseline file not found: ${abs}`);
  }
  const text = fs.readFileSync(abs, "utf8");
  const doc = parseBaselineFile(text, abs);
  const set = new Set<string>();
  for (const e of doc.suppress) {
    const fake: Issue = {
      code: e.code,
      severity: "error",
      message: "",
      file:
        e.file.length > 0
          ? path.resolve(projectRoot, ...e.file.split("/"))
          : undefined,
      line: e.line || undefined,
      column: e.column || undefined,
      key: e.key || undefined,
    };
    set.add(baselineKeyForIssue(projectRoot, fake));
  }
  return set;
}

export function filterIssuesByBaseline(
  projectRoot: string,
  issues: Issue[],
  baselineKeys: Set<string>,
): Issue[] {
  return issues.filter((i) => !baselineKeys.has(baselineKeyForIssue(projectRoot, i)));
}

export function issuesToBaselineEntries(
  projectRoot: string,
  issues: Issue[],
): BaselineEntry[] {
  const seen = new Set<string>();
  const out: BaselineEntry[] = [];
  for (const i of issues) {
    const k = baselineKeyForIssue(projectRoot, i);
    if (seen.has(k)) continue;
    seen.add(k);
    const filePart = i.file
      ? path
          .relative(projectRoot, path.resolve(i.file))
          .split(path.sep)
          .join("/")
      : "";
    out.push({
      code: i.code,
      file: filePart,
      line: i.line ?? 0,
      column: i.column ?? 0,
      key: i.key ?? "",
    });
  }
  return out.sort((a, b) => {
    const af = `${a.code}\0${a.file}\0${a.line}`;
    const bf = `${b.code}\0${b.file}\0${b.line}`;
    return af.localeCompare(bf);
  });
}

export function mergeBaselineFile(
  existingPath: string | null,
  projectRoot: string,
  newEntries: BaselineEntry[],
): BaselineFile {
  const merged = new Map<string, BaselineEntry>();
  if (existingPath && fs.existsSync(existingPath)) {
    const prev = parseBaselineFile(
      fs.readFileSync(existingPath, "utf8"),
      existingPath,
    );
    for (const e of prev.suppress) {
      const fake: Issue = {
        code: e.code,
        severity: "error",
        message: "",
        file:
          e.file.length > 0
            ? path.resolve(projectRoot, ...e.file.split("/"))
            : undefined,
        line: e.line || undefined,
        column: e.column || undefined,
        key: e.key || undefined,
      };
      merged.set(baselineKeyForIssue(projectRoot, fake), e);
    }
  }
  for (const e of newEntries) {
    const fake: Issue = {
      code: e.code,
      severity: "error",
      message: "",
      file:
        e.file.length > 0
          ? path.resolve(projectRoot, ...e.file.split("/"))
          : undefined,
      line: e.line || undefined,
      column: e.column || undefined,
      key: e.key || undefined,
    };
    merged.set(baselineKeyForIssue(projectRoot, fake), e);
  }
  return {
    version: BASELINE_VERSION,
    suppress: [...merged.values()].sort((a, b) => {
      const af = `${a.code}\0${a.file}\0${a.line}`;
      const bf = `${b.code}\0${b.file}\0${b.line}`;
      return af.localeCompare(bf);
    }),
  };
}

export function writeBaselineFile(absPath: string, doc: BaselineFile): void {
  fs.writeFileSync(absPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
}
