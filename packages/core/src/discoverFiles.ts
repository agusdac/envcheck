import fs from "node:fs";
import path from "node:path";
import fg from "fast-glob";
import ignoreFactory from "ignore";
import type { Ignore } from "ignore";
import type { EnvCheckConfig } from "./types.js";
import { gitTrackedFiles, isGitRepo, toPosixRel } from "./gitFiles.js";
import { getGitWorkTreeRoot } from "./projectRoot.js";

function createIgnore(): Ignore {
  return (ignoreFactory as unknown as () => Ignore)();
}

const SOURCE_GLOB = "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue}";

function loadGitignoreRules(root: string): string {
  const p = path.join(root, ".gitignore");
  if (!fs.existsSync(p)) return "";
  return fs.readFileSync(p, "utf8");
}

export async function discoverSourceFiles(
  root: string,
  config: EnvCheckConfig,
): Promise<string[]> {
  const ig = createIgnore();
  ig.add(loadGitignoreRules(root));
  ig.add(config.ignorePatterns);

  const raw = await fg([SOURCE_GLOB], {
    cwd: root,
    absolute: true,
    onlyFiles: true,
    dot: true,
    followSymbolicLinks: false,
    ignore: ["**/node_modules/**"],
  });

  const filtered = raw.filter((abs) => {
    const rel = toPosixRel(root, abs);
    return !ig.ignores(rel);
  });

  if (config.preferGitTrackedFiles && isGitRepo(root)) {
    const tracked = gitTrackedFiles(root);
    const gitTop = getGitWorkTreeRoot(root);
    return filtered.filter((abs) => {
      let rel: string;
      if (gitTop) {
        try {
          rel = toPosixRel(fs.realpathSync(gitTop), fs.realpathSync(abs));
        } catch {
          rel = toPosixRel(gitTop, abs);
        }
      } else {
        rel = toPosixRel(root, abs);
      }
      return tracked.has(rel);
    });
  }

  return filtered;
}

/** All text-like files for secret scan (broader than source) */
const SECRET_GLOB = "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,json,yml,yaml,md,html,css,scss,env,example,txt}";

export async function discoverSecretScanFiles(
  root: string,
  config: EnvCheckConfig,
  noGitignore: boolean,
): Promise<string[]> {
  const ig = createIgnore();
  if (!noGitignore) {
    ig.add(loadGitignoreRules(root));
  }
  ig.add(config.ignorePatterns);
  ig.add(config.secretIgnorePaths);

  const raw = await fg([SECRET_GLOB], {
    cwd: root,
    absolute: true,
    onlyFiles: true,
    dot: true,
    followSymbolicLinks: false,
    ignore: ["**/node_modules/**"],
  });

  let list = raw.filter((abs) => {
    const rel = toPosixRel(root, abs);
    return !ig.ignores(rel);
  });

  if (config.preferGitTrackedFiles && !noGitignore && isGitRepo(root)) {
    const tracked = gitTrackedFiles(root);
    const gitTop = getGitWorkTreeRoot(root);
    list = list.filter((abs) => {
      let rel: string;
      if (gitTop) {
        try {
          rel = toPosixRel(fs.realpathSync(gitTop), fs.realpathSync(abs));
        } catch {
          rel = toPosixRel(gitTop, abs);
        }
      } else {
        rel = toPosixRel(root, abs);
      }
      return tracked.has(rel);
    });
  }

  return list;
}
