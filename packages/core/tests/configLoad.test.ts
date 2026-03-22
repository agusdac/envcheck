import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  test("rejects invalid JSON in .envcheckrc.json", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-cfg-"));
    fs.writeFileSync(path.join(tmp, ".envcheckrc.json"), "{ not json", "utf8");
    await expect(loadConfig(tmp)).rejects.toThrow(/invalid JSON/i);
  });

  test("rejects invalid failOn in .envcheckrc.json", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-cfg2-"));
    fs.writeFileSync(
      path.join(tmp, ".envcheckrc.json"),
      JSON.stringify({ failOn: "critical" }),
      "utf8",
    );
    await expect(loadConfig(tmp)).rejects.toThrow(/invalid failOn/i);
  });

  test("resolves relative explicit config path against project root", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-cfg3-"));
    const sub = path.join(tmp, "cfg");
    fs.mkdirSync(sub);
    fs.writeFileSync(
      path.join(sub, "ec.config.ts"),
      `export default { reportUnused: false };\n`,
      "utf8",
    );
    const c = await loadConfig(tmp, "cfg/ec.config.ts");
    expect(c.reportUnused).toBe(false);
  });
});
