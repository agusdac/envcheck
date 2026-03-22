import { describe, expect, test } from "bun:test";
import { getExitCode } from "../src/exitCode.js";
import type { Report } from "../src/types.js";

function report(partial: Partial<Report["summary"]>): Report {
  return {
    root: "/",
    issues: [],
    summary: {
      errors: 0,
      warnings: 0,
      infos: 0,
      ...partial,
    },
    referencedKeys: [],
    exampleKeys: [],
    envKeys: [],
    runtimeConfigKeys: [],
  };
}

describe("getExitCode", () => {
  test("failOn none always 0", () => {
    expect(getExitCode(report({ errors: 5, warnings: 3 }), "none")).toBe(0);
  });

  test("failOn error only counts errors", () => {
    expect(getExitCode(report({ errors: 0, warnings: 2 }), "error")).toBe(0);
    expect(getExitCode(report({ errors: 1, warnings: 0 }), "error")).toBe(1);
    expect(
      getExitCode(report({ errors: 0, warnings: 0, infos: 9 }), "error"),
    ).toBe(0);
  });

  test("failOn warning counts errors or warnings", () => {
    expect(getExitCode(report({ errors: 0, warnings: 0 }), "warning")).toBe(0);
    expect(getExitCode(report({ errors: 0, warnings: 1 }), "warning")).toBe(1);
    expect(getExitCode(report({ errors: 1, warnings: 0 }), "warning")).toBe(1);
  });
});
