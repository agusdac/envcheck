export type Severity = "error" | "warning" | "info";

export type IssueCode =
  | "env.missing_in_env"
  | "env.missing_in_example"
  | "env.duplicate_key"
  | "env.empty_value"
  | "usage.undocumented"
  | "usage.unused"
  | "usage.dynamic_access"
  | "usage.vue_parse_error"
  | "secret.exposed"
  | "schema.invalid_value"
  | "schema.missing_required"
  | "schema.unknown_key";

export interface Issue {
  code: IssueCode;
  severity: Severity;
  message: string;
  file?: string;
  line?: number;
  column?: number;
  key?: string;
  meta?: Record<string, unknown>;
}

export interface Report {
  root: string;
  issues: Issue[];
  summary: {
    errors: number;
    warnings: number;
    infos: number;
  };
  /** Keys discovered in code (best-effort) */
  referencedKeys: string[];
  /** Keys from .env.example */
  exampleKeys: string[];
  /** Keys from env files union */
  envKeys: string[];
  /** Keys from nuxt runtimeConfig (NUXT_* style) */
  runtimeConfigKeys: string[];
}

export interface EnvCheckConfig {
  roots: string[];
  /** Relative to each root */
  envFiles: string[];
  exampleFile: string;
  ignorePatterns: string[];
  /** Globs or regex strings for secret allowlist on matched content */
  secretAllowlist: (string | RegExp)[];
  /** Paths relative to root to skip for secret scan */
  secretIgnorePaths: string[];
  failOn: "error" | "warning" | "none";
  /** Keys that need not appear in .env.example */
  ignoreUndocumentedKeys: string[];
  /** Report keys in example but never referenced */
  reportUnused: boolean;
  /** Warn on empty values in .env */
  reportEmptyEnvValues: boolean;
  /** Use git-tracked file list when inside a git repo */
  preferGitTrackedFiles: boolean;
  /** Schema module path relative to first root (e.g. ./env.schema.ts) */
  schemaPath?: string;
  /** Config module path relative to first root (e.g. ./envcheck.config.ts) */
  configPath?: string;
  /**
   * Optional baseline file (relative to project root) listing suppressed findings.
   * See docs/BASELINE.md.
   */
  baselinePath?: string;
  /**
   * When true (default), human CLI output appends “How to fix” guidance after findings.
   * Set false for compact logs (e.g. CI). Ignored for `--json` / `--sarif`.
   */
  showFixHints: boolean;
}
