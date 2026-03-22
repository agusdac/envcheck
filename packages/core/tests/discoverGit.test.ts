import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { discoverSourceFiles } from "../src/discoverFiles.js";
import { defaultConfig } from "../src/defaultConfig.js";

function git(repo: string, args: string) {
  execSync(`git ${args}`, { cwd: repo, stdio: "pipe" });
}

describe("discoverSourceFiles with preferGitTrackedFiles (nested package root)", () => {
  test("keeps tracked files when project root is a subfolder of the git work tree", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-git-nested-"));
    const pkg = path.join(tmp, "packages", "app");
    fs.mkdirSync(path.join(pkg, "src"), { recursive: true });
    const tsFile = path.join(pkg, "src", "tracked.ts");
    fs.writeFileSync(tsFile, "export const x = process.env.FOO;\n");

    git(tmp, "init");
    git(tmp, 'config user.email "t@t.com"');
    git(tmp, 'config user.name "t"');
    git(tmp, "add -A");
    git(tmp, 'commit -m "init"');

    const files = await discoverSourceFiles(pkg, {
      ...defaultConfig,
      preferGitTrackedFiles: true,
    });
    const names = files.map((f) => path.basename(f));
    expect(names).toContain("tracked.ts");
  });
});
