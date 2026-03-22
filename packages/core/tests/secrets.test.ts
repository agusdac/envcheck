import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defaultConfig } from "../src/defaultConfig.js";
import { scanFileForSecrets } from "../src/secrets/scanSecrets.js";

const cfg = { ...defaultConfig, roots: ["."] };

describe("scanFileForSecrets", () => {
  test("detects JWT-shaped token in source line", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-sec-"));
    const file = path.join(dir, "leak.ts");
    fs.writeFileSync(
      file,
      'const t = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhIjoiYiJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";\n',
      "utf8",
    );
    const issues = scanFileForSecrets(file, cfg);
    expect(issues.some((i) => (i.meta?.ruleId as string) === "jwt")).toBe(
      true,
    );
  });

  test("respects secretAllowlist string match on line", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-sec2-"));
    const file = path.join(dir, "ok.ts");
    const line =
      'const x = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhIjoiYiJ9.SIG";\n';
    fs.writeFileSync(file, `// ALLOW_JWT_HERE ${line}`, "utf8");
    const withAllow = {
      ...cfg,
      secretAllowlist: ["ALLOW_JWT_HERE"],
    };
    const issues = scanFileForSecrets(file, withAllow);
    expect(issues.filter((i) => i.code === "secret.exposed")).toHaveLength(0);
  });
});
