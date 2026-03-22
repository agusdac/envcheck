import { describe, expect, test } from "bun:test";
import type { ZodIssue } from "zod";
import { z } from "zod";
import {
  schemaIssueMessage,
  validateEnvAgainstSchema,
} from "../src/schema/validateSchema.js";

describe("validateEnvAgainstSchema", () => {
  test("attaches .env file and line for invalid number coercion", () => {
    const schema = z.object({
      NUM_DAYS: z.coerce.number().int().positive(),
    });
    const envPath = "/proj/.env";
    const issues = validateEnvAgainstSchema(
      { NUM_DAYS: "three" },
      schema,
      [],
      {
        envKeySource: new Map([
          ["NUM_DAYS", { path: envPath, line: 4 }],
        ]),
      },
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.code).toBe("schema.invalid_value");
    expect(issues[0]!.file).toBe(envPath);
    expect(issues[0]!.line).toBe(4);
    expect(issues[0]!.key).toBe("NUM_DAYS");
    expect(issues[0]!.message).toContain("NUM_DAYS");
    expect(issues[0]!.message).toContain("number");
  });

  test("attaches .env line for invalid enum", () => {
    const schema = z.object({
      APP_MODE: z.enum(["development", "production"]),
    });
    const envPath = "/proj/.env";
    const issues = validateEnvAgainstSchema(
      { APP_MODE: "staging" },
      schema,
      [],
      {
        envKeySource: new Map([
          ["APP_MODE", { path: envPath, line: 2 }],
        ]),
      },
    );
    expect(issues[0]!.code).toBe("schema.invalid_value");
    expect(issues[0]!.message).toContain("staging");
    expect(issues[0]!.message).toContain("development");
    expect(issues[0]!.file).toBe(envPath);
    expect(issues[0]!.line).toBe(2);
  });

  test("unknown_key includes .env.example line when provided", () => {
    const schema = z.object({ A: z.string() });
    const exPath = "/proj/.env.example";
    const issues = validateEnvAgainstSchema(
      { A: "x" },
      schema,
      ["A", "ORPHAN"],
      {
        envKeySource: new Map(),
        exampleFile: {
          path: exPath,
          keyLines: new Map([
            ["A", 1],
            ["ORPHAN", 5],
          ]),
        },
      },
    );
    const unk = issues.find((i) => i.code === "schema.unknown_key");
    expect(unk?.key).toBe("ORPHAN");
    expect(unk?.file).toBe(exPath);
    expect(unk?.line).toBe(5);
  });
});

describe("schemaIssueMessage", () => {
  test("uses raw string when Zod reports nan for number coercion", () => {
    const issue = {
      code: "invalid_type" as const,
      expected: "number" as const,
      received: "nan" as const,
      path: ["NUM_DAYS"],
      message: "Expected number, received nan",
    } satisfies ZodIssue;
    const msg = schemaIssueMessage({ NUM_DAYS: "three" }, issue);
    expect(msg).toContain("three");
    expect(msg).toContain("number");
  });
});
