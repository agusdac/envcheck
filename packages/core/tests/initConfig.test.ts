import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildEnvCheckConfigTs,
  discoverEnvFilenamesAtRoot,
} from "../src/initConfig.js";

describe("discoverEnvFilenamesAtRoot", () => {
  test("finds .env and .env.local; skips .env.example", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "envcheck-init-"));
    fs.writeFileSync(path.join(root, ".env"), "A=1\n");
    fs.writeFileSync(path.join(root, ".env.local"), "B=2\n");
    fs.writeFileSync(path.join(root, ".env.example"), "A=\n");
    expect(discoverEnvFilenamesAtRoot(root).sort()).toEqual([
      ".env",
      ".env.local",
    ]);
  });

  test("skips .env.sample and .env.template", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "envcheck-init2-"));
    fs.writeFileSync(path.join(root, ".env"), "X=1\n");
    fs.writeFileSync(path.join(root, ".env.sample"), "Y=\n");
    fs.writeFileSync(path.join(root, ".env.template"), "Z=\n");
    expect(discoverEnvFilenamesAtRoot(root)).toEqual([".env"]);
  });

  test("returns empty for a file path (not a directory)", () => {
    const f = path.join(os.tmpdir(), `envcheck-nodir-${Date.now()}`);
    fs.writeFileSync(f, "x");
    try {
      expect(discoverEnvFilenamesAtRoot(f)).toEqual([]);
    } finally {
      fs.unlinkSync(f);
    }
  });
});

describe("buildEnvCheckConfigTs", () => {
  test("includes discovered files and defineConfig import", () => {
    const src = buildEnvCheckConfigTs({
      envFiles: [".env.production"],
    });
    expect(src).toContain('from "@agusdac/envcheck-core"');
    expect(src).toContain("defineConfig");
    expect(src).toContain(".env.production");
    expect(src).toContain("roots:");
    expect(src).toContain("preferGitTrackedFiles");
    expect(src).toContain("showFixHints");
    expect(src).toContain("EnvCheckConfig");
    expect(src).toContain("satisfies Partial<EnvCheckConfig>");
    expect(src).toContain("baselinePath");
  });
});
