import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  baselineKeyForIssue,
  filterIssuesByBaseline,
  issuesToBaselineEntries,
  loadBaseline,
  mergeBaselineFile,
  parseBaselineFile,
  writeBaselineFile,
} from "../src/baseline.js";
import type { Issue } from "../src/types.js";

describe("baseline", () => {
  test("baselineKeyForIssue is stable for relative file", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-bk-"));
    fs.mkdirSync(path.join(root, "src"), { recursive: true });
    const file = path.join(root, "src", "a.ts");
    fs.writeFileSync(file, "");
    const issue: Issue = {
      code: "usage.undocumented",
      severity: "warning",
      message: "m",
      file,
      line: 2,
      column: 1,
      key: "FOO",
    };
    expect(baselineKeyForIssue(root, issue)).toBe(
      "usage.undocumented|src/a.ts|2|1|FOO",
    );
  });

  test("filterIssuesByBaseline removes matched rows", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-bk2-"));
    const f = path.join(root, "x.ts");
    fs.writeFileSync(f, "");
    const issues: Issue[] = [
      {
        code: "secret.exposed",
        severity: "error",
        message: "m",
        file: f,
        line: 1,
        column: 1,
      },
      {
        code: "usage.unused",
        severity: "info",
        message: "u",
        key: "K",
      },
    ];
    const set = new Set([baselineKeyForIssue(root, issues[0]!)]);
    const out = filterIssuesByBaseline(root, issues, set);
    expect(out).toHaveLength(1);
    expect(out[0]!.code).toBe("usage.unused");
  });

  test("parseBaselineFile round-trip", () => {
    const raw = JSON.stringify({
      version: 1,
      suppress: [
        {
          code: "secret.exposed",
          file: "app.vue",
          line: 4,
          column: 1,
          key: "",
          reason: "fixture",
        },
      ],
    });
    const doc = parseBaselineFile(raw, "inline");
    expect(doc.suppress).toHaveLength(1);
    expect(doc.suppress[0]!.reason).toBe("fixture");
  });

  test("loadBaseline and mergeBaselineFile", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-bl-"));
    const root = tmp;
    const p = path.join(tmp, ".envcheck-baseline.json");
    writeBaselineFile(p, {
      version: 1,
      suppress: [
        {
          code: "usage.unused",
          file: "",
          line: 0,
          column: 0,
          key: "OLD",
        },
      ],
    });
    const set = loadBaseline(root, p);
    const key = baselineKeyForIssue(root, {
      code: "usage.unused",
      severity: "info",
      message: "m",
      key: "OLD",
    });
    expect(set.has(key)).toBe(true);

    const merged = mergeBaselineFile(
      p,
      root,
      issuesToBaselineEntries(root, [
        {
          code: "usage.unused",
          severity: "info",
          message: "m",
          key: "NEW",
        },
      ]),
    );
    expect(merged.suppress.some((e) => e.key === "OLD")).toBe(true);
    expect(merged.suppress.some((e) => e.key === "NEW")).toBe(true);
  });
});
