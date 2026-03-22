/**
 * Minimal dotenv-style parser: KEY=value, optional export, quotes, comments.
 */
export function parseDotenv(content: string): Map<string, string> {
  const { map } = parseDotenvDetailed(content);
  return map;
}

export function parseDotenvDetailed(content: string): {
  map: Map<string, string>;
  duplicateKeys: string[];
  /** 1-based line of the last assignment for each key (matches `map` values). */
  keyLines: Map<string, number>;
} {
  const map = new Map<string, string>();
  const seen = new Set<string>();
  const duplicateKeys: string[] = [];
  const keyLines = new Map<string, number>();
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]!.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) line = line.slice(7).trim();
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (seen.has(key)) duplicateKeys.push(key);
    seen.add(key);
    map.set(key, value);
    keyLines.set(key, i + 1);
  }
  return { map, duplicateKeys, keyLines };
}

export function parseDotenvKeys(content: string): string[] {
  return [...parseDotenv(content).keys()];
}
