import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  findProjectRoot,
  resolveExplicitRoot,
} from "../src/projectRoot.js";

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "env-check-pr-"));
}

describe("findProjectRoot", () => {
  test("finds parent with package.json", () => {
    const root = tmpDir();
    const nested = path.join(root, "a", "b");
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    expect(findProjectRoot(nested)).toBe(path.resolve(root));
  });

  test("finds directory with nuxt.config.ts only", () => {
    const root = tmpDir();
    fs.writeFileSync(path.join(root, "nuxt.config.ts"), "export default {}");
    expect(findProjectRoot(root)).toBe(path.resolve(root));
  });

  test("returns null when no markers in tree", () => {
    const root = tmpDir();
    const nested = path.join(root, "x");
    fs.mkdirSync(nested, { recursive: true });
    expect(findProjectRoot(nested)).toBeNull();
  });

  test("finds .env.example as marker", () => {
    const root = tmpDir();
    fs.writeFileSync(path.join(root, ".env.example"), "X=\n");
    expect(findProjectRoot(root)).toBe(path.resolve(root));
  });

  test("prefers nearest marker when nested under same tree", () => {
    const root = tmpDir();
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    const sub = path.join(root, "packages", "app");
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(sub, "package.json"), "{}");
    expect(findProjectRoot(sub)).toBe(path.resolve(sub));
  });
});

describe("resolveExplicitRoot", () => {
  test("resolves relative path from cwd", () => {
    const root = tmpDir();
    const sub = path.join(root, "app");
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(sub, "package.json"), "{}");
    expect(resolveExplicitRoot(sub, ".")).toBe(path.resolve(sub));
  });

  test("walks up ancestors until relative root exists (nested cwd)", () => {
    const mono = tmpDir();
    const fixture = path.join(mono, "fixtures", "demo");
    fs.mkdirSync(fixture, { recursive: true });
    fs.writeFileSync(path.join(fixture, "package.json"), "{}");
    const deepCli = path.join(mono, "packages", "cli");
    fs.mkdirSync(deepCli, { recursive: true });
    const rel = path.join("fixtures", "demo");
    expect(resolveExplicitRoot(deepCli, rel)).toBe(path.resolve(fixture));
  });

  test("normalizes absolute path", () => {
    const root = tmpDir();
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    const abs = path.join(root, ".");
    expect(resolveExplicitRoot("/tmp", abs)).toBe(path.resolve(abs));
  });
});
