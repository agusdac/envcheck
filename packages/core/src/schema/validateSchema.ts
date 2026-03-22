import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createJiti } from "jiti";
import type { ZodIssue, ZodObject, ZodRawShape } from "zod";
import type { Issue } from "../types.js";

export type EnvSchema = ZodObject<ZodRawShape>;

export interface SchemaValidateLocations {
  /** First defining line per env key (merged env files order). */
  envKeySource?: ReadonlyMap<string, { path: string; line: number }>;
  /** `.env.example` path and 1-based line per key (for schema.unknown_key). */
  exampleFile?: { path: string; keyLines: ReadonlyMap<string, number> };
}

function primaryKeyFromZodPath(pathSegs: (string | number)[]): string | undefined {
  if (pathSegs.length === 0) return undefined;
  return String(pathSegs[0]);
}

function formatEnumOptions(options: readonly unknown[]): string {
  return options.map((o) => JSON.stringify(String(o))).join(" | ");
}

/** TypeScript-flavored messages for common Zod failures (env values are always strings before coercion). */
export function schemaIssueMessage(
  envMap: Record<string, string | undefined>,
  issue: ZodIssue,
): string {
  const key =
    issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)";
  const raw = key !== "(root)" ? envMap[key] : undefined;

  if (issue.code === "invalid_enum_value") {
    const opts = formatEnumOptions(issue.options);
    const got =
      raw !== undefined ? JSON.stringify(raw) : JSON.stringify(issue.received);
    return `${key}: Type ${got} is not assignable to ${opts}.`;
  }

  if (issue.code === "invalid_type") {
    const expected = issue.expected;
    let receivedLabel: string;
    if (issue.received === "nan" && raw !== undefined) {
      receivedLabel = JSON.stringify(raw);
    } else {
      receivedLabel = `'${issue.received}'`;
    }
    return `${key}: Type ${receivedLabel} is not assignable to type '${expected}'.`;
  }

  return `${key}: ${issue.message}`;
}

export async function loadEnvSchema(
  root: string,
  schemaPath?: string,
): Promise<EnvSchema | null> {
  const candidates = [
    schemaPath,
    "env.schema.ts",
    "env.schema.mjs",
  ].filter(Boolean) as string[];

  for (const rel of candidates) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    if (rel.endsWith(".ts")) {
      try {
        const jiti = createJiti(import.meta.url, {
          interopDefault: true,
        });
        const mod = jiti(path.resolve(abs)) as {
          envSchema?: EnvSchema;
          default?: EnvSchema;
        };
        const s = mod.envSchema ?? mod.default;
        if (s && typeof s.safeParse === "function") return s;
      } catch {
        continue;
      }
    }
    if (rel.endsWith(".mjs") || rel.endsWith(".js")) {
      try {
        const mod = (await import(pathToFileURL(abs).href)) as {
          envSchema?: EnvSchema;
          default?: EnvSchema;
        };
        const s = mod.envSchema ?? mod.default;
        if (s && typeof s.safeParse === "function") return s;
      } catch {
        continue;
      }
    }
  }
  return null;
}

export function validateEnvAgainstSchema(
  envMap: Record<string, string | undefined>,
  schema: EnvSchema,
  exampleKeys: string[],
  locations?: SchemaValidateLocations,
): Issue[] {
  const issues: Issue[] = [];
  const result = schema.safeParse(envMap);
  if (!result.success) {
    for (const e of result.error.issues) {
      const key = primaryKeyFromZodPath(e.path) ?? "(root)";
      const envKey = key === "(root)" ? undefined : key;
      const loc = envKey
        ? locations?.envKeySource?.get(envKey)
        : undefined;
      const message = schemaIssueMessage(envMap, e);
      if (e.code === "invalid_type" || e.code === "invalid_enum_value") {
        issues.push({
          code: "schema.invalid_value",
          severity: "error",
          message,
          key: envKey,
          file: loc?.path,
          line: loc?.line,
          meta: { zodCode: e.code },
        });
      } else if (e.code === "too_small" && e.type === "string") {
        issues.push({
          code: "schema.missing_required",
          severity: "error",
          message,
          key: envKey,
          file: loc?.path,
          line: loc?.line,
        });
      } else {
        issues.push({
          code: "schema.invalid_value",
          severity: "error",
          message,
          key: envKey,
          file: loc?.path,
          line: loc?.line,
        });
      }
    }
  }

  const shape = schema.shape as Record<string, unknown>;
  const exMeta = locations?.exampleFile;
  for (const k of exampleKeys) {
    if (!(k in shape)) {
      const line = exMeta?.keyLines.get(k);
      issues.push({
        code: "schema.unknown_key",
        severity: "warning",
        message: `Key in .env.example not present in schema: ${k}`,
        key: k,
        file: exMeta?.path,
        line,
      });
    }
  }

  return issues;
}
