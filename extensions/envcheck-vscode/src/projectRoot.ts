import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PROJECT_MARKERS = [
  "package.json",
  "nuxt.config.ts",
  "nuxt.config.js",
  "nuxt.config.mjs",
  ".env.example",
] as const;

function directoryHasMarker(dir: string): boolean {
  return PROJECT_MARKERS.some((name) => fs.existsSync(path.join(dir, name)));
}

function getGitWorkTreeRoot(startDir: string): string | null {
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
