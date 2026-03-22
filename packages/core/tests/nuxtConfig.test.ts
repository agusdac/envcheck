import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  extractNuxtRuntimeConfigKeys,
  nuxtRuntimePathToEnvKey,
} from "../src/nuxtConfig.js";

describe("nuxtRuntimePathToEnvKey", () => {
  test("maps camelCase private key to NUXT_*", () => {
    expect(nuxtRuntimePathToEnvKey(["apiSecret"], false)).toBe("NUXT_API_SECRET");
  });

  test("maps public nested key", () => {
    expect(nuxtRuntimePathToEnvKey(["siteUrl"], true)).toBe(
      "NUXT_PUBLIC_SITE_URL",
    );
  });

  test("maps multi-segment private path", () => {
    expect(nuxtRuntimePathToEnvKey(["db", "hostName"], false)).toBe(
      "NUXT_DB_HOST_NAME",
    );
  });
});

describe("extractNuxtRuntimeConfigKeys", () => {
  test("reads defineNuxtConfig runtimeConfig from temp file", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "env-check-nuxt-"));
    const file = path.join(dir, "nuxt.config.ts");
    fs.writeFileSync(
      file,
      `declare function defineNuxtConfig<T>(c: T): T;
export default defineNuxtConfig({
  runtimeConfig: {
    fooBar: "",
    public: { apiBase: "" },
  },
});
`,
      "utf8",
    );
    const keys = extractNuxtRuntimeConfigKeys(file).sort();
    expect(keys).toContain("NUXT_FOO_BAR");
    expect(keys).toContain("NUXT_PUBLIC_API_BASE");
  });

  test("returns empty array for missing file", () => {
    expect(extractNuxtRuntimeConfigKeys("/nonexistent/nuxt.config.ts")).toEqual(
      [],
    );
  });
});
