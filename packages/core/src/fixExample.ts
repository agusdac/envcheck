import fs from "node:fs";
import path from "node:path";
import type { EnvCheckConfig } from "./types.js";
import { readExampleMap } from "./envCollect.js";

export function appendMissingExampleKeys(
  root: string,
  config: EnvCheckConfig,
  keys: string[],
): { added: string[]; path: string } {
  const p = path.join(root, config.exampleFile);
  const existing = readExampleMap(root, config);
  const added: string[] = [];
  let body = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
  if (body.length && !body.endsWith("\n")) body += "\n";
  for (const k of keys) {
    if (existing.has(k)) continue;
    added.push(k);
    body += `${k}=\n`;
    existing.set(k, "");
  }
  if (added.length) fs.writeFileSync(p, body, "utf8");
  return { added, path: p };
}
