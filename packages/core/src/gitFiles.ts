import { execSync } from "node:child_process";
import path from "node:path";
import { getGitWorkTreeRoot } from "./projectRoot.js";

export function isGitRepo(root: string): boolean {
  try {
    execSync("git rev-parse --git-dir", {
      cwd: root,
      stdio: "pipe",
      encoding: "utf8",
    });
    return true;
  } catch {
    return false;
  }
}

/** Relative posix paths from repository root (runs `git ls-files` at the work tree top). */
export function gitTrackedFiles(root: string): Set<string> {
  const out = new Set<string>();
  try {
    const top = getGitWorkTreeRoot(root);
    const cwd = top ?? root;
    const buf = execSync("git ls-files -z", {
      cwd,
      encoding: "buffer",
      maxBuffer: 50 * 1024 * 1024,
    });
    const s = buf.toString("utf8");
    for (const part of s.split("\0")) {
      if (part) out.add(part.replace(/\\/g, "/"));
    }
  } catch {
    /* empty */
  }
  return out;
}

export function toPosixRel(root: string, absPath: string): string {
  const rel = path.relative(root, absPath);
  return rel.split(path.sep).join("/") || ".";
}
