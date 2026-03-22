import fs from "node:fs";
import path from "node:path";
import { parseDotenvDetailed } from "./parseDotenv.js";
import type { EnvCheckConfig } from "./types.js";

export interface EnvFileSnapshot {
  path: string;
  keys: string[];
  values: Map<string, string>;
  duplicateKeys: string[];
  /** 1-based line of the last assignment per key in this file. */
  keyLines: Map<string, number>;
}

export function collectEnvSnapshots(
  root: string,
  config: EnvCheckConfig,
): EnvFileSnapshot[] {
  const snaps: EnvFileSnapshot[] = [];
  for (const rel of config.envFiles) {
    const p = path.join(root, rel);
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, "utf8");
    const { map: values, duplicateKeys, keyLines } = parseDotenvDetailed(content);
    snaps.push({
      path: p,
      keys: [...values.keys()],
      values,
      duplicateKeys,
      keyLines,
    });
  }
  return snaps;
}

export function unionKeys(snapshots: EnvFileSnapshot[]): Set<string> {
  const s = new Set<string>();
  for (const sn of snapshots) {
    for (const k of sn.keys) s.add(k);
  }
  return s;
}

export function exampleKeys(root: string, config: EnvCheckConfig): string[] {
  const p = path.join(root, config.exampleFile);
  if (!fs.existsSync(p)) return [];
  const content = fs.readFileSync(p, "utf8");
  return [...parseDotenvDetailed(content).map.keys()];
}

export function readExampleMap(
  root: string,
  config: EnvCheckConfig,
): Map<string, string> {
  const p = path.join(root, config.exampleFile);
  if (!fs.existsSync(p)) return new Map();
  return parseDotenvDetailed(fs.readFileSync(p, "utf8")).map;
}
