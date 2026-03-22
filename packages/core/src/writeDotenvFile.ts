/**
 * Serialize a value for a dotenv assignment (right-hand side).
 */
export function formatDotenvValue(value: string): string {
  if (value === "") return "";
  const needs =
    /[\s#'"`$\\]/.test(value) ||
    value.includes("\n") ||
    value.includes("\r") ||
    value.includes("=");
  if (!needs) return value;
  const escaped = value
    .replaceAll("\\", "\\\\")
    .replaceAll("\r\n", "\n")
    .replaceAll("\n", "\\n")
    .replaceAll('"', '\\"');
  return `"${escaped}"`;
}

/** Matches `KEY=value` and `KEY = value` (optional spaces around `=`). */
const ASSIGN_RE =
  /^(\s*)(export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/;

export interface WriteDotenvFileResult {
  warnings: string[];
}

/**
 * Merge `entries` into an existing dotenv file (or create new), preserving
 * comments and non-assignment lines. Updates the first assignment per key;
 * drops later duplicate assignments for keys still in `entries`. Removes
 * assignment lines for keys not in `entries`. Appends missing keys at EOF.
 */
export function writeDotenvFileFromEntries(
  content: string | undefined,
  entries: Map<string, string>,
): { body: string; result: WriteDotenvFileResult } {
  const warnings: string[] = [];
  const eol = content?.includes("\r\n") ? "\r\n" : "\n";
  const lines =
    content === undefined || content === ""
      ? []
      : content.split(/\r?\n/);
  const updatedFirst = new Set<string>();
  const out: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      out.push(line);
      continue;
    }
    const m = line.match(ASSIGN_RE);
    if (!m) {
      out.push(line);
      continue;
    }
    const indent = m[1] ?? "";
    const exportPart = m[2] ?? "";
    const key = m[3]!;
    if (!entries.has(key)) {
      continue;
    }
    if (updatedFirst.has(key)) {
      warnings.push(
        `Removed duplicate assignment for "${key}" (kept first updated line).`,
      );
      continue;
    }
    const rhs = formatDotenvValue(entries.get(key) ?? "");
    out.push(`${indent}${exportPart}${key}=${rhs}`);
    updatedFirst.add(key);
  }

  const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
  const toAppend: string[] = [];
  for (const [key, value] of entries) {
    if (updatedFirst.has(key)) continue;
    if (!KEY_RE.test(key)) {
      warnings.push(`Skipped invalid key "${key}".`);
      continue;
    }
    toAppend.push(`${key}=${formatDotenvValue(value)}`);
  }
  if (toAppend.length) {
    if (out.length && out[out.length - 1]!.trim() !== "") {
      out.push("");
    }
    out.push(...toAppend);
  }

  const body = out.join(eol) + (out.length ? eol : "");
  return { body, result: { warnings } };
}
