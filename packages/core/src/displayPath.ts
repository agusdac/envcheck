import path from "node:path";

/**
 * Pick the deepest `roots` entry that contains `absPath`, and return a posix path
 * relative to that root; otherwise fall back to `path.relative(fallbackRoot, absPath)`.
 */
export function relativizePathWithRoots(
  roots: string[],
  fallbackRoot: string,
  absPath: string,
): string {
  const normalizedFile = path.normalize(absPath);
  const sorted = [...roots].sort((a, b) => b.length - a.length);
  for (const r of sorted) {
    const nr = path.normalize(r);
    if (normalizedFile === nr || normalizedFile.startsWith(nr + path.sep)) {
      return path.relative(nr, normalizedFile).split(path.sep).join("/") || ".";
    }
  }
  return (
    path.relative(path.normalize(fallbackRoot), normalizedFile).split(path.sep).join("/") ||
    "."
  );
}
