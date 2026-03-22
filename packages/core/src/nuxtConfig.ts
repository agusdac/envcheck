import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

/**
 * Nuxt runtimeConfig keys map to env vars: NUXT_* and NUXT_PUBLIC_*.
 */

function camelToSnakeTokens(name: string): string[] {
  const spaced = name.replace(/([a-z])([A-Z])/g, "$1_$2");
  return spaced.split("_").filter(Boolean);
}

function envKeyForPath(segments: string[], isPublic: boolean): string {
  const tokens = segments.flatMap((s) => camelToSnakeTokens(s));
  const parts = isPublic ? ["NUXT", "PUBLIC", ...tokens] : ["NUXT", ...tokens];
  return parts.map((s) => s.toUpperCase()).join("_");
}

/** Maps `runtimeConfig` path segments to Nuxt env var names (for tests and tooling). */
export function nuxtRuntimePathToEnvKey(
  segments: string[],
  isPublic: boolean,
): string {
  return envKeyForPath(segments, isPublic);
}

function flattenRuntimeConfigObject(
  node: ts.ObjectLiteralExpression,
  prefix: string[],
  isPublic: boolean,
  out: Set<string>,
): void {
  for (const prop of node.properties) {
    if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop))
      continue;
    let name: string | undefined;
    if (ts.isPropertyAssignment(prop)) {
      const nn = prop.name;
      if (ts.isIdentifier(nn)) name = nn.text;
      else if (ts.isStringLiteral(nn)) name = nn.text;
    } else if (ts.isShorthandPropertyAssignment(prop)) {
      name = prop.name.text;
    }
    if (!name) continue;
    const nextPrefix = [...prefix, name];
    const init = ts.isPropertyAssignment(prop) ? prop.initializer : undefined;
    if (init && ts.isObjectLiteralExpression(init)) {
      if (name === "public" && prefix.length === 0) {
        flattenRuntimeConfigObject(init, [], true, out);
      } else {
        flattenRuntimeConfigObject(init, nextPrefix, isPublic, out);
      }
      continue;
    }
    out.add(envKeyForPath(nextPrefix, isPublic));
  }
}

export function extractNuxtRuntimeConfigKeys(filePath: string): string[] {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, "utf8");
  if (!content.includes("defineNuxtConfig")) return [];

  const program = ts.createProgram([filePath], {
    allowJs: true,
    checkJs: false,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
  });
  const sf = program.getSourceFile(filePath);
  if (!sf) return [];

  const out = new Set<string>();
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "defineNuxtConfig" &&
      node.arguments[0] &&
      ts.isObjectLiteralExpression(node.arguments[0])
    ) {
      const root = node.arguments[0];
      for (const prop of root.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const nm = prop.name;
        const key =
          ts.isIdentifier(nm) ? nm.text : ts.isStringLiteral(nm) ? nm.text : "";
        if (key !== "runtimeConfig") continue;
        if (ts.isObjectLiteralExpression(prop.initializer)) {
          flattenRuntimeConfigObject(prop.initializer, [], false, out);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return [...out];
}

export function findNuxtConfigPaths(root: string): string[] {
  const names = ["nuxt.config.ts", "nuxt.config.mjs", "nuxt.config.js"];
  return names
    .map((n) => path.join(root, n))
    .filter((p) => fs.existsSync(p));
}
