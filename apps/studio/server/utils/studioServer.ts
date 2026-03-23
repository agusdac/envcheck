import path from "node:path";
import type { H3Event } from "h3";
import { createError, getHeader, getQuery } from "h3";
import type { EnvCheckConfig } from "@agusdac/envcheck-core";

export function getStudioRoot(): string | null {
  const r = process.env.ENV_CHECK_STUDIO_ROOT?.trim();
  if (!r) return null;
  return path.resolve(r);
}

export function getStudioToken(): string | null {
  const t = process.env.ENV_CHECK_STUDIO_TOKEN?.trim();
  return t || null;
}

export function requireStudioAuth(event: H3Event): void {
  const expected = getStudioToken();
  if (!expected) {
    throw createError({
      statusCode: 503,
      statusMessage: "Studio not configured (start via envcheck ui)",
    });
  }
  const auth = getHeader(event, "authorization");
  const bearer =
    auth?.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const q = getQuery(event);
  const queryToken =
    typeof q.token === "string" ? q.token.trim() : undefined;
  const token = bearer || queryToken || "";
  if (!token || token !== expected) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }
}

/** Resolve path under project root; rejects escapes. */
export function resolveUnderProjectRoot(
  projectRoot: string,
  relativePath: string,
): string {
  const pr = path.resolve(projectRoot);
  const abs = path.normalize(path.resolve(pr, relativePath));
  const prefix = pr.endsWith(path.sep) ? pr : pr + path.sep;
  if (abs !== pr && !abs.startsWith(prefix)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid path" });
  }
  return abs;
}

export function allowedWritableAbsPaths(
  projectRoot: string,
  config: EnvCheckConfig,
): Set<string> {
  const set = new Set<string>();
  const pr = path.resolve(projectRoot);
  for (const sub of config.roots) {
    const base = path.resolve(pr, sub);
    if (base !== pr && !base.startsWith(pr + path.sep)) continue;
    for (const ef of config.envFiles) {
      set.add(path.normalize(path.resolve(base, ef)));
    }
    set.add(path.normalize(path.resolve(base, config.exampleFile)));
  }
  return set;
}

export function assertWritablePath(
  projectRoot: string,
  config: EnvCheckConfig,
  relativePath: string,
): string {
  const abs = resolveUnderProjectRoot(projectRoot, relativePath);
  const allowed = allowedWritableAbsPaths(projectRoot, config);
  if (!allowed.has(abs)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Path is not an allowed env or example file",
    });
  }
  return abs;
}

export function relativeToProject(
  projectRoot: string,
  absolutePath: string,
): string {
  return path.relative(path.resolve(projectRoot), absolutePath) || ".";
}
