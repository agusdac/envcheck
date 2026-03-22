import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.join(__dirname, "..", "src", "index.ts");

/** Bun can execute the TypeScript entry directly. */
function runCli(args: string[]) {
  return spawnSync("bun", [cliEntry, ...args], {
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  });
}

describe("CLI", () => {
  test("--help lists check (default), init, and ui", () => {
    const r = runCli(["--help"]);
    expect(r.status).toBe(0);
    const out = `${r.stdout}\n${r.stderr}`;
    expect(out).toContain("init");
    expect(out).toContain("check");
    expect(out).toContain("ui");
  });

  test("ui --help lists --port, --no-open, and --chdir", () => {
    const r = runCli(["ui", "--help"]);
    expect(r.status).toBe(0);
    const out = `${r.stdout}\n${r.stderr}`;
    expect(out).toContain("--port");
    expect(out).toContain("--no-open");
    expect(out).toContain("--chdir");
  });

  test("init --help shows --force", () => {
    const r = runCli(["init", "--help"]);
    expect(r.status).toBe(0);
    const out = `${r.stdout}\n${r.stderr}`;
    expect(out).toContain("--force");
  });

  test("check --help lists --quiet and --no-color", () => {
    const r = runCli(["check", "--help"]);
    expect(r.status).toBe(0);
    const out = `${r.stdout}\n${r.stderr}`;
    expect(out).toContain("--quiet");
    expect(out).toContain("--no-color");
  });

  test("-V prints version", () => {
    const r = runCli(["-V"]);
    expect(r.status).toBe(0);
    expect(`${r.stdout}${r.stderr}`.trim().length).toBeGreaterThan(0);
  });

  test("--chdir uses nested folder for root auto-detect", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "envcheck-cli-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}\n");
    const app = path.join(root, "nested", "app");
    fs.mkdirSync(app, { recursive: true });
    fs.writeFileSync(path.join(app, "nuxt.config.ts"), "export default {}\n");
    fs.writeFileSync(path.join(app, ".env.example"), "X=\n");

    const r = spawnSync(
      "bun",
      [cliEntry, "check", "--chdir", path.join("nested", "app"), "--skip-secrets", "--fail-on", "none"],
      {
        encoding: "utf8",
        cwd: root,
        env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
      },
    );
    expect(r.status).toBe(0);
    const out = `${r.stdout}\n${r.stderr}`;
    expect(out).toContain("env.missing_in_env");
    expect(out).toContain("[X]");
  });

  test("ENV_CHECK_START_DIR uses nested app while cwd is monorepo root", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "envcheck-cli-"));
    fs.writeFileSync(path.join(root, "package.json"), "{}\n");
    const app = path.join(root, "nested", "app");
    fs.mkdirSync(app, { recursive: true });
    fs.writeFileSync(path.join(app, "nuxt.config.ts"), "export default {}\n");
    fs.writeFileSync(path.join(app, ".env.example"), "X=\n");

    const r = spawnSync(
      "bun",
      [cliEntry, "check", "--skip-secrets", "--fail-on", "none"],
      {
        encoding: "utf8",
        cwd: root,
        env: {
          ...process.env,
          FORCE_COLOR: "0",
          NO_COLOR: "1",
          ENV_CHECK_START_DIR: path.join("nested", "app"),
        },
      },
    );
    expect(r.status).toBe(0);
    const out = `${r.stdout}\n${r.stderr}`;
    expect(out).toContain("env.missing_in_env");
    expect(out).toContain("[X]");
  });
});
