import path from "node:path";
import { pathToFileURL } from "node:url";
import { SECRET_PATTERNS } from "./secrets/patterns.js";
import type { Report } from "./types.js";

function fileUriForSarif(absPath: string): string {
  const u = pathToFileURL(path.normalize(absPath));
  return u.href;
}

function sarifSecretRules(): object[] {
  const rules = SECRET_PATTERNS.map((p) => ({
    id: p.id,
    shortDescription: { text: `Possible secret (${p.id})` },
  }));
  rules.push({
    id: "entropy",
    shortDescription: { text: "High-entropy string (possible secret)" },
  });
  return rules;
}

export function reportToSarif(report: Report, toolName = "envcheck"): object {
  const runs: object[] = [
    {
      tool: {
        driver: {
          name: toolName,
          informationUri: "https://www.npmjs.com/package/@envcheck/core",
          rules: sarifSecretRules(),
        },
      },
      results: report.issues
        .filter((i) => i.code === "secret.exposed")
        .map((i) => ({
          ruleId: (i.meta?.ruleId as string) ?? "secret.exposed",
          message: { text: i.message },
          level: i.severity === "error" ? "error" : "warning",
          locations: i.file
            ? [
                {
                  physicalLocation: {
                    artifactLocation: { uri: fileUriForSarif(i.file) },
                    region: {
                      startLine: i.line ?? 1,
                      startColumn: i.column ?? 1,
                    },
                  },
                },
              ]
            : [],
        })),
    },
  ];

  return {
    $schema:
      "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json",
    version: "2.1.0",
    runs,
  };
}
