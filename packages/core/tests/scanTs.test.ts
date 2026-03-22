import { describe, expect, test } from "bun:test";
import {
  createSourceFileFromCode,
  scanTypeScriptLike,
} from "../src/scanTs.js";

describe("scanTypeScriptLike", () => {
  test("collects process.env.KEY", () => {
    const sf = createSourceFileFromCode(
      "x.ts",
      "void process.env.API_BASE_URL;\n",
    );
    const r = scanTypeScriptLike(sf, "x.ts");
    expect([...r.keys]).toContain("API_BASE_URL");
  });

  test("collects import.meta.env custom key", () => {
    const sf = createSourceFileFromCode(
      "x.ts",
      "void import.meta.env.VITE_APP_TITLE;\n",
    );
    const r = scanTypeScriptLike(sf, "x.ts");
    expect([...r.keys]).toContain("VITE_APP_TITLE");
  });

  test("skips import.meta.env built-in MODE", () => {
    const sf = createSourceFileFromCode("x.ts", "void import.meta.env.MODE;\n");
    const r = scanTypeScriptLike(sf, "x.ts");
    expect([...r.keys]).not.toContain("MODE");
  });

  test("counts dynamic element access on process.env", () => {
    const sf = createSourceFileFromCode(
      "x.ts",
      "declare const k: string;\nvoid process.env[k];\n",
    );
    const r = scanTypeScriptLike(sf, "x.ts");
    expect(r.dynamicAccess).toBeGreaterThanOrEqual(1);
  });
});
