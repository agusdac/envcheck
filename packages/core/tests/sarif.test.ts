import { describe, expect, test } from "bun:test";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { reportToSarif } from "../src/sarif.js";

describe("reportToSarif", () => {
  test("uses file:// URIs for artifact locations", () => {
    const abs = path.resolve("/tmp", "app", "secret.ts");
    const doc = reportToSarif({
      root: "/tmp",
      issues: [
        {
          code: "secret.exposed",
          severity: "error",
          message: "x",
          file: abs,
          line: 2,
          column: 1,
          meta: { ruleId: "jwt" },
        },
      ],
      summary: { errors: 1, warnings: 0, infos: 0 },
      referencedKeys: [],
      exampleKeys: [],
      envKeys: [],
      runtimeConfigKeys: [],
    }) as {
      runs: Array<{
        results: Array<{
          ruleId: string;
          locations: Array<{ physicalLocation: { artifactLocation: { uri: string } } }>;
        }>;
      }>;
    };
    expect(doc.runs[0]!.results[0]!.ruleId).toBe("jwt");
    const uri = doc.runs[0]!.results[0]!.locations[0]!.physicalLocation.artifactLocation.uri;
    expect(uri).toBe(pathToFileURL(abs).href);
  });

  test("uses npm package informationUri", () => {
    const doc = reportToSarif({
      root: ".",
      issues: [],
      summary: { errors: 0, warnings: 0, infos: 0 },
      referencedKeys: [],
      exampleKeys: [],
      envKeys: [],
      runtimeConfigKeys: [],
    }) as { runs: Array<{ tool: { driver: { informationUri: string } } }> };
    expect(doc.runs[0]!.tool.driver.informationUri).toContain("npmjs.com");
  });

  test("driver lists pattern rules plus entropy", () => {
    const doc = reportToSarif({
      root: ".",
      issues: [],
      summary: { errors: 0, warnings: 0, infos: 0 },
      referencedKeys: [],
      exampleKeys: [],
      envKeys: [],
      runtimeConfigKeys: [],
    }) as { runs: Array<{ tool: { driver: { rules: Array<{ id: string }> } } }> };
    const ids = new Set(doc.runs[0]!.tool.driver.rules.map((r) => r.id));
    expect(ids.has("jwt")).toBe(true);
    expect(ids.has("entropy")).toBe(true);
  });
});
