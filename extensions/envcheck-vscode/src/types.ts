/** Mirrors @agusdac/envcheck-core Report / Issue for JSON parsing. */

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
  referencedKeys: string[];
  exampleKeys: string[];
  envKeys: string[];
  runtimeConfigKeys: string[];
}

/** Same order as packages/core ISSUE_DISPLAY_ORDER for output channel grouping. */
export const ISSUE_DISPLAY_ORDER: IssueCode[] = [
  "secret.exposed",
  "schema.invalid_value",
  "schema.missing_required",
  "schema.unknown_key",
  "env.missing_in_env",
  "env.missing_in_example",
  "env.duplicate_key",
  "env.empty_value",
  "usage.undocumented",
  "usage.unused",
  "usage.dynamic_access",
  "usage.vue_parse_error",
];
