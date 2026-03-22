import type { EnvCheckConfig } from "./types.js";

export const defaultConfig: EnvCheckConfig = {
  roots: ["."],
  envFiles: [".env", ".env.local", ".env.development", ".env.production"],
  exampleFile: ".env.example",
  ignorePatterns: [
    "**/node_modules/**",
    "**/dist/**",
    "**/.nuxt/**",
    "**/.output/**",
    "**/coverage/**",
    "**/.git/**",
  ],
  secretAllowlist: [],
  secretIgnorePaths: [],
  failOn: "error",
  ignoreUndocumentedKeys: [
    "NODE_ENV",
    "MODE",
    "BASE_URL",
    "DEV",
    "PROD",
    "SSR",
    "CI",
    "DEBUG",
  ],
  reportUnused: true,
  reportEmptyEnvValues: false,
  preferGitTrackedFiles: true,
  showFixHints: true,
};
