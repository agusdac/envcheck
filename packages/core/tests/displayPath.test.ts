import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { relativizePathWithRoots } from "../src/displayPath.js";

describe("relativizePathWithRoots", () => {
  test("uses deepest matching root", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-dp-"));
    const a = tmp;
    const b = path.join(tmp, "pkg");
    fs.mkdirSync(path.join(b, "src"), { recursive: true });
    const file = path.join(b, "src", "x.ts");
    fs.writeFileSync(file, "");
    expect(relativizePathWithRoots([a, b], a, file)).toBe("src/x.ts");
  });

  test("falls back when file is outside all roots", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-dp2-"));
    const root = tmp;
    const outside = path.join(path.dirname(tmp), `outside-${Date.now()}.ts`);
    fs.writeFileSync(outside, "");
    try {
      const rel = relativizePathWithRoots([root], root, outside);
      expect(rel.startsWith("..")).toBe(true);
    } finally {
      fs.unlinkSync(outside);
    }
  });
});
