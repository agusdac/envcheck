import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defaultConfig } from "../src/defaultConfig.js";
import { runCheck } from "../src/runCheck.js";

function baseConfig(root: string) {
  return {
    ...defaultConfig,
    roots: [root],
    preferGitTrackedFiles: false,
  };
}

describe("runCheck", () => {
  test("flags key in example missing from env files", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-rc-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    fs.writeFileSync(path.join(root, ".env.example"), "MISSING_FROM_ENV=\n");
    fs.writeFileSync(path.join(root, ".env"), "OTHER=1\n");
    const report = await runCheck({
      cwd: root,
      config: baseConfig(root),
      skipSecrets: true,
    });
    expect(
      report.issues.some(
        (i) => i.code === "env.missing_in_env" && i.key === "MISSING_FROM_ENV",
      ),
    ).toBe(true);
  });

  test("flags key in env missing from example", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-rc2-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    fs.writeFileSync(path.join(root, ".env.example"), "SHARED=\n");
    fs.writeFileSync(path.join(root, ".env"), "SHARED=1\nORPHAN=2\n");
    const report = await runCheck({
      cwd: root,
      config: baseConfig(root),
      skipSecrets: true,
    });
    expect(
      report.issues.some(
        (i) => i.code === "env.missing_in_example" && i.key === "ORPHAN",
      ),
    ).toBe(true);
  });

  test("detects process.env key in TypeScript file", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-rc3-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    fs.writeFileSync(path.join(root, ".env.example"), "");
    fs.writeFileSync(path.join(root, ".env"), "");
    fs.writeFileSync(
      path.join(root, "app.ts"),
      'const _u = process.env.MY_CUSTOM_FLAG;\n',
      "utf8",
    );
    const report = await runCheck({
      cwd: root,
      config: baseConfig(root),
      skipSecrets: true,
    });
    expect(report.referencedKeys).toContain("MY_CUSTOM_FLAG");
    expect(
      report.issues.some(
        (i) => i.code === "usage.undocumented" && i.key === "MY_CUSTOM_FLAG",
      ),
    ).toBe(true);
  });

  test("emits warning when Vue SFC fails to parse", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-vue-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    fs.writeFileSync(path.join(root, ".env.example"), "");
    fs.writeFileSync(path.join(root, ".env"), "");
    fs.writeFileSync(
      path.join(root, "bad.vue"),
      "<template><div></div></template>\n<script setup>export default {\n",
      "utf8",
    );
    const report = await runCheck({
      cwd: root,
      config: baseConfig(root),
      skipSecrets: true,
    });
    expect(
      report.issues.some((i) => i.code === "usage.vue_parse_error"),
    ).toBe(true);
  });

  test("missing baseline file skips suppressions (no throw)", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-bl-miss-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    fs.writeFileSync(path.join(root, ".env.example"), "");
    fs.writeFileSync(path.join(root, ".env"), "");
    fs.writeFileSync(
      path.join(root, "app.ts"),
      'void process.env.UNDOCUMENTED;\n',
      "utf8",
    );
    const report = await runCheck({
      cwd: root,
      config: {
        ...baseConfig(root),
        baselinePath: ".envcheck-baseline.json",
      },
      baselinePath: path.join(root, ".envcheck-baseline.json"),
      skipSecrets: true,
    });
    expect(
      report.issues.some(
        (i) => i.code === "usage.undocumented" && i.key === "UNDOCUMENTED",
      ),
    ).toBe(true);
  });
});
