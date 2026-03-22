import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Files that indicate a JS/TS app root for envcheck. */
const PROJECT_MARKERS = [
  "package.json",
  "nuxt.config.ts",
  "nuxt.config.js",
  "nuxt.config.mjs",
  ".env.example",
] as const;

function directoryHasMarker(dir: string): boolean {
  return PROJECT_MARKERS.some((name) =>
    fs.existsSync(path.join(dir, name)),
  );
}

/** Git repository work tree root, or null if not inside a git repo. */
export function getGitWorkTreeRoot(startDir: string): string | null {
  try {
    const out = execSync("git rev-parse --show-toplevel", {
      cwd: startDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return path.resolve(out);
  } catch {
    return null;
  }
}

/**
 * Walk upward from `startDir` to find a directory containing a project marker.
 * Stops at the filesystem root, or above the git work tree when `git` applies.
 */
export function findProjectRoot(startDir: string): string | null {
  let dir = path.resolve(startDir);
  const gitTop = getGitWorkTreeRoot(dir);

  while (true) {
    if (directoryHasMarker(dir)) return dir;

    const parent = path.dirname(dir);
    if (parent === dir) break;

    if (gitTop) {
      const rel = path.relative(gitTop, parent);
      if (rel.startsWith("..") || path.isAbsolute(rel)) break;
    }

    dir = parent;
  }

  return null;
}

/**
 * Resolve an explicit `--root` path.
 * Absolute `root` is normalized and returned (even if missing).
 * Relative `root` is tried as `path.resolve(ancestor, root)` for `ancestor` walking from `cwd` up to the filesystem root; first existing path wins. Otherwise returns `path.resolve(cwd, root)`.
 */
export function resolveExplicitRoot(cwd: string, root: string): string {
  if (path.isAbsolute(root)) {
    return path.normalize(root);
  }

  let dir = path.resolve(cwd);
  while (true) {
    const candidate = path.resolve(dir, root);
    if (fs.existsSync(candidate)) return candidate;

    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  return path.resolve(cwd, root);
}
