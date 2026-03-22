import { parse as parseSfc } from "@vue/compiler-sfc";
import { createSourceFileFromCode, scanTypeScriptLike } from "./scanTs.js";
import type { ScanTsResult } from "./scanTs.js";

export function scanVueFile(absPath: string, content: string): ScanTsResult {
  const merged: ScanTsResult = {
    keys: new Set(),
    dynamicAccess: 0,
    issues: [],
  };
  const { descriptor, errors } = parseSfc(content, { filename: absPath });
  if (errors.length) {
    const first = errors[0]?.message ?? "unknown error";
    merged.issues.push({
      code: "usage.vue_parse_error",
      severity: "warning",
      message: `Vue SFC parse failed (${errors.length} error(s)) — env usage in this file may be missed: ${first}`,
      file: absPath,
      line: 1,
      meta: { errorCount: errors.length },
    });
    return merged;
  }
  const blocks = [
    descriptor.script?.content,
    descriptor.scriptSetup?.content,
  ].filter(Boolean) as string[];

  let i = 0;
  for (const code of blocks) {
    const virtualName = `${absPath}.${i++}.ts`;
    const sf = createSourceFileFromCode(virtualName, code);
    const r = scanTypeScriptLike(sf, virtualName);
    for (const k of r.keys) merged.keys.add(k);
    merged.dynamicAccess += r.dynamicAccess;
    merged.issues.push(...r.issues);
  }
  return merged;
}
