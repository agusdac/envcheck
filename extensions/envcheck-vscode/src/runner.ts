import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Report } from "./types.js";

export interface RunEnvcheckOptions {
  workspaceFolder: string;
  projectRoot: string;
  executableSetting: string;
  skipSecrets: boolean;
  extraArgs: string[];
}

function monorepoCliJs(workspaceFolder: string): string | null {
  let dir = path.resolve(workspaceFolder);
  for (let i = 0; i < 10; i++) {
    const p = path.join(dir, "packages", "cli", "dist", "index.js");
    if (fs.existsSync(p)) return p;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

function resolveExecutable(
  workspaceFolder: string,
  setting: string,
): { command: string; fileArgs: string[] } {
  const trimmed = setting.trim();
  if (trimmed) {
    if (trimmed.endsWith(".js") && fs.existsSync(trimmed)) {
      return { command: process.execPath, fileArgs: [path.resolve(trimmed)] };
    }
    return { command: trimmed, fileArgs: [] };
  }
  const bundled = monorepoCliJs(workspaceFolder);
  if (bundled) {
    return { command: process.execPath, fileArgs: [bundled] };
  }
  return { command: "envcheck", fileArgs: [] };
}

export function runEnvcheckJson(
  opts: RunEnvcheckOptions,
): Promise<{ report: Report | null; stderr: string; exitCode: number | null }> {
  const { command, fileArgs } = resolveExecutable(
    opts.workspaceFolder,
    opts.executableSetting,
  );

  const args = [
    ...fileArgs,
    "check",
    "--json",
    "--fail-on",
    "none",
    "-r",
    opts.projectRoot,
  ];
  if (opts.skipSecrets) args.push("--skip-secrets");
  args.push(...opts.extraArgs);

  return new Promise((resolvePromise) => {
    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    const child = spawn(command, args, {
      cwd: opts.workspaceFolder,
      env: { ...process.env },
      windowsHide: true,
    });
    child.stdout?.on("data", (d: Buffer) => chunks.push(d));
    child.stderr?.on("data", (d: Buffer) => errChunks.push(d));
    child.on("error", (err) => {
      errChunks.push(Buffer.from(String(err)));
      resolvePromise({
        report: null,
        stderr: Buffer.concat(errChunks).toString("utf8"),
        exitCode: -1,
      });
    });
    child.on("close", (code) => {
      const stdout = Buffer.concat(chunks).toString("utf8").trim();
      const stderr = Buffer.concat(errChunks).toString("utf8");
      let report: Report | null = null;
      if (stdout) {
        try {
          report = JSON.parse(stdout) as Report;
          if (!report || !Array.isArray(report.issues)) report = null;
        } catch {
          report = null;
        }
      }
      resolvePromise({ report, stderr, exitCode: code });
    });
  });
}
