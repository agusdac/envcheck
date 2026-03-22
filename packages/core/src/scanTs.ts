import { Node, type SourceFile, Project } from "ts-morph";
import type { Issue } from "./types.js";

const IMPORT_META_BUILTIN = new Set([
  "MODE",
  "BASE_URL",
  "DEV",
  "PROD",
  "SSR",
  "KEY",
  "VITE_USER_NODE_ENV",
]);

export interface ScanTsResult {
  keys: Set<string>;
  dynamicAccess: number;
  issues: Issue[];
}

function isImportMeta(node: Node): boolean {
  return Node.isMetaProperty(node);
}

function isProcessEnvExpression(node: Node): boolean {
  if (!Node.isPropertyAccessExpression(node)) return false;
  if (node.getName() !== "env") return false;
  const exp = node.getExpression();
  return Node.isIdentifier(exp) && exp.getText() === "process";
}

function isImportMetaEnvExpression(node: Node): boolean {
  if (!Node.isPropertyAccessExpression(node)) return false;
  if (node.getName() !== "env") return false;
  return isImportMeta(node.getExpression());
}

function getElementStringKey(node: Node): string | null {
  if (!Node.isElementAccessExpression(node)) return null;
  const arg = node.getArgumentExpression();
  if (!arg) return null;
  if (Node.isStringLiteral(arg) || Node.isNoSubstitutionTemplateLiteral(arg)) {
    return arg.getLiteralText();
  }
  return null;
}

export function scanTypeScriptLike(
  sourceFile: SourceFile,
  _fileLabel: string,
): ScanTsResult {
  const keys = new Set<string>();
  let dynamicAccess = 0;
  const issues: Issue[] = [];

  sourceFile.forEachDescendant((node) => {
    if (Node.isPropertyAccessExpression(node)) {
      const name = node.getName();
      const expr = node.getExpression();

      if (isProcessEnvExpression(expr)) {
        keys.add(name);
        return;
      }

      if (isImportMetaEnvExpression(expr)) {
        if (!IMPORT_META_BUILTIN.has(name)) keys.add(name);
        return;
      }
    }

    if (Node.isElementAccessExpression(node)) {
      const expr = node.getExpression();
      const keyLit = getElementStringKey(node);
      if (Node.isPropertyAccessExpression(expr) && isProcessEnvExpression(expr)) {
        if (!keyLit) dynamicAccess++;
        else keys.add(keyLit);
        return;
      }
      if (
        Node.isPropertyAccessExpression(expr) &&
        isImportMetaEnvExpression(expr)
      ) {
        if (!keyLit) dynamicAccess++;
        else if (!IMPORT_META_BUILTIN.has(keyLit)) keys.add(keyLit);
      }
    }
  });

  const text = sourceFile.getFullText();
  const rtRe =
    /useRuntimeConfig\s*\(\s*\)\s*(?:\?\.|\.)?\s*(?:public\s*(?:\?\.|\.)?\s*)?([A-Za-z_][\w]*)/g;
  let m: RegExpExecArray | null;
  while ((m = rtRe.exec(text)) !== null) {
    keys.add(m[1]!);
  }

  const varRe =
    /(?:const|let|var)\s+(\w+)\s*=\s*useRuntimeConfig\s*\(\s*\)/g;
  const varNames = new Set<string>();
  while ((m = varRe.exec(text)) !== null) {
    varNames.add(m[1]!);
  }
  for (const vn of varNames) {
    const propRe = new RegExp(
      `\\b${vn}\\s*(?:\\?\\.|\\.)\\s*(?:public\\s*(?:\\?\\.|\\.)\\s*)?([A-Za-z_][\\w]*)`,
      "g",
    );
    while ((m = propRe.exec(text)) !== null) {
      keys.add(m[1]!);
    }
  }

  const markRe =
    /(?:envcheck|env-check):\s*used\s+([A-Z][A-Z0-9_]*)/gi;
  while ((m = markRe.exec(text)) !== null) {
    keys.add(m[1]!);
  }

  return { keys, dynamicAccess, issues };
}

export function createSourceFileFromCode(
  filePath: string,
  code: string,
): SourceFile {
  const project = new Project({ useInMemoryFileSystem: true });
  return project.createSourceFile(filePath, code, { overwrite: true });
}
