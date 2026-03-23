#!/usr/bin/env node
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { program } from "commander";
import pc from "picocolors";
import {
  buildEnvCheckConfigTs,
  discoverEnvFilenamesAtRoot,
  findProjectRoot,
  FIX_HINTS,
  getExitCode,
  ISSUE_DISPLAY_ORDER,
  loadConfig,
  relativizePathWithRoots,
  reportToSarif,
  resolveExplicitRoot,
  runCheck,
  type Issue,
  type IssueCode,
  type Report,
} from "@agusdac/envcheck-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgPath = path.join(__dirname, "..", "package.json");
const pkgVersion = fs.existsSync(pkgPath)
  ? ((JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { version?: string })
    .version ?? "0.0.0")
  : "0.0.0";

const sym = {
  error: pc.red("✖"),
  warn: pc.yellow("⚠"),
  info: pc.blue("ℹ"),
  section: pc.magenta("▸"),
  ok: pc.green("✓"),
} as const;

function formatHuman(
  report: Report,
  options: {
    showFixHints: boolean;
    displayRoots: string[];
    displayFallbackRoot: string;
  },
): void {
  const byCode = new Map<string, Issue[]>();
  for (const i of report.issues) {
    const list = byCode.get(i.code) ?? [];
    list.push(i);
    byCode.set(i.code, list);
  }

  const e = report.summary.errors;
  const w = report.summary.warnings;
  const n = report.summary.infos;
  console.log(
    pc.bold(
      `${sym.ok} envcheck ${pc.dim(`v${pkgVersion}`)} — ` +
      `${e ? pc.red(String(e)) : pc.dim("0")} errors · ` +
      `${w ? pc.yellow(String(w)) : pc.dim("0")} warnings · ` +
      `${n ? pc.cyan(String(n)) : pc.dim("0")} infos\n`,
    ),
  );

  const order = ISSUE_DISPLAY_ORDER;

  for (const code of order) {
    const list = byCode.get(code);
    if (!list?.length) continue;
    console.log(`${sym.section} ${pc.bold(pc.cyan(code))}`);
    for (const i of list) {
      const rel = i.file
        ? relativizePathWithRoots(
          options.displayRoots,
          options.displayFallbackRoot,
          i.file,
        )
        : "";
      const loc =
        i.file && i.line ? `${rel}:${i.line}` : i.file ? rel : "";
      const mark =
        i.severity === "error"
          ? sym.error
          : i.severity === "warning"
            ? sym.warn
            : sym.info;
      const key = i.key ? pc.dim(` [${i.key}]`) : "";
      console.log(
        `  ${mark}${key} ${i.message}${loc ? pc.dim(` · ${loc}`) : ""}`,
      );
    }
    console.log();
  }

  const extra = [...byCode.keys()].filter(
    (c) => !(order as readonly string[]).includes(c),
  );
  for (const code of extra) {
    const list = byCode.get(code)!;
    console.log(`${sym.section} ${pc.bold(pc.cyan(code))}`);
    for (const i of list) {
      console.log(`  ${sym.info} ${i.message}`);
    }
    console.log();
  }

  if (report.issues.length === 0) {
    console.log(pc.green(`${sym.ok} No issues found.`));
    return;
  }

  if (!options.showFixHints) return;

  const codesPresent = [...new Set(report.issues.map((i) => i.code))];
  const hintOrder = [...order, ...extra];
  const codesForHints = hintOrder.filter((c) => codesPresent.includes(c as IssueCode));

  console.log(pc.bold(pc.yellow(`${sym.section} How to fix (so the next run can pass)`)));
  console.log(
    pc.dim(
      "Exit code 1 means findings matched your --fail-on threshold. Address the items above, then re-run envcheck.\n",
    ),
  );
  for (const code of codesForHints) {
    const hint = FIX_HINTS[code as IssueCode];
    if (!hint) continue;
    console.log(pc.cyan(`  ${code}`));
    console.log(pc.dim(`    ${hint}`));
    console.log();
  }
}

/** Tab-separated rows for VS Code / Cursor problem matchers (path, line, col, severity, code, message). */
function printQuietSummary(
  report: Report,
  failOn: "error" | "warning" | "none",
  exitCode: number,
): void {
  const { errors, warnings, infos } = report.summary;
  const wouldFail =
    failOn === "none"
      ? "no"
      : failOn === "error"
        ? errors > 0
          ? "yes"
          : "no"
        : errors > 0 || warnings > 0
          ? "yes"
          : "no";
  console.log(
    `envcheck: ${errors} errors, ${warnings} warnings, ${infos} infos · root ${report.root} · fail-on ${failOn} (would fail: ${wouldFail}) · exit ${exitCode}`,
  );
}

function printVscodeProblems(
  report: Report,
  roots: string[],
  fallbackRoot: string,
): void {
  for (const i of report.issues) {
    if (!i.file || !i.line) continue;
    const rel = relativizePathWithRoots(roots, fallbackRoot, i.file);
    const col = i.column ?? 1;
    const msg = i.message.replace(/\t/g, " ").replace(/\r?\n/g, " ");
    console.log(
      [rel, String(i.line), String(col), i.severity, i.code, msg].join("\t"),
    );
  }
}

/**
 * Base directory for auto-detecting project root (`findProjectRoot`) and for
 * resolving relative `--root`.
 * Precedence: `-C`/`--chdir` > `ENV_CHECK_START_DIR` > `INIT_CWD` > `process.cwd()`.
 */
function resolveDetectionStartDir(chdirOpt: string | undefined): string {
  const base = process.cwd();
  if (chdirOpt) {
    const abs = path.resolve(base, chdirOpt);
    if (!fs.existsSync(abs)) {
      console.error(
        pc.red(`${sym.error} --chdir not found: ${abs}`),
      );
      process.exit(2);
    }
    return abs;
  }
  const envStart = process.env.ENV_CHECK_START_DIR?.trim();
  if (envStart) {
    const abs = path.resolve(envStart);
    if (!fs.existsSync(abs)) {
      console.error(
        pc.red(
          `${sym.error} ENV_CHECK_START_DIR not found: ${abs}`,
        ),
      );
      process.exit(2);
    }
    return abs;
  }
  const init = process.env.INIT_CWD?.trim();
  if (init) {
    const abs = path.resolve(init);
    if (fs.existsSync(abs)) return abs;
  }
  return base;
}

function resolveCliRoot(rootOpt: string | undefined, startDir: string): string {
  const root = rootOpt
    ? resolveExplicitRoot(startDir, rootOpt)
    : findProjectRoot(startDir);

  if (!root) {
    console.error(
      pc.red(
        `${sym.error} Could not find a project root from ${startDir}. ` +
        "Looked for package.json, nuxt.config.(ts|js|mjs), or .env.example there and in parents " +
        "(stopping at the git work tree when applicable). Pass --root explicitly or use -C/--chdir.",
      ),
    );
    process.exit(2);
  }

  if (!fs.existsSync(root)) {
    console.error(pc.red(`${sym.error} Root not found: ${root}`));
    process.exit(2);
  }

  return root;
}

function resolveStudioDir(): string {
  const req = createRequire(import.meta.url);
  try {
    return path.dirname(req.resolve("@agusdac/envcheck-studio/package.json"));
  } catch {
    const entryDir = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(entryDir, "..", "..", "..");
    return path.join(repoRoot, "apps", "studio");
  }
}

function openBrowser(url: string): void {
  try {
    if (process.platform === "win32") {
      spawn("cmd", ["/c", "start", "", url], {
        detached: true,
        stdio: "ignore",
      }).unref();
    } else if (process.platform === "darwin") {
      spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    } else {
      spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
    }
  } catch {
    /* ignore */
  }
}

program
  .name("envcheck")
  .description("Env drift, usage, secrets, and schema checks for JS/TS/Vue/Nuxt")
  .version(pkgVersion, "-V, --version")
  .option(
    "--no-color",
    "Disable ANSI colors (NO_COLOR and picocolors also apply)",
  );

const checkCmd = program
  .command("check", { isDefault: true })
  .description("Run all checks (default command)")
  .option(
    "-C, --chdir <dir>",
    "Directory to start project root detection from (before -r/--root; default: ENV_CHECK_START_DIR, INIT_CWD, or cwd)",
  )
  .option(
    "-r, --root <dir>",
    "Project root (omit to auto-detect from cwd: package.json, nuxt.config.*, or .env.example)",
  )
  .option("-c, --config <file>", "Path to envcheck.config.ts")
  .option("--json", "Print JSON report")
  .option("--sarif", "Print SARIF JSON (secret findings)")
  .option("--skip-secrets", "Skip secret scanning")
  .option(
    "--include-gitignored",
    "Include gitignored files in secret scan",
  )
  .option("--fix-example", "Add missing keys to .env.example (placeholders)")
  .option(
    "--baseline [file]",
    "Suppress issues listed in baseline file (default file: .envcheck-baseline.json)",
  )
  .option(
    "--no-baseline",
    "Ignore baselinePath from config (do not load suppressions)",
  )
  .option(
    "--update-baseline <file>",
    "Merge current findings into baseline file (creates or updates JSON)",
  )
  .option(
    "--fail-on <level>",
    "Exit 1 threshold: error | warning | none (omit to use config failOn, else error)",
  )
  .option(
    "--vscode-problems",
    "After the human report, print tab-separated problems (path, line, col, severity, code, message) for editor tasks",
  )
  .option(
    "-q, --quiet",
    "Print a one-line summary instead of the grouped human report",
  )
  .option("--summary", "Same as --quiet")
  .option(
    "--no-color",
    "Disable ANSI colors (NO_COLOR is also honored)",
  )
  .action(async () => {
    try {
      const opts = checkCmd.opts<{
        chdir?: string;
        root?: string;
        config?: string;
        json?: boolean;
        sarif?: boolean;
        skipSecrets?: boolean;
        includeGitignored?: boolean;
        fixExample?: boolean;
        failOn?: string;
        baseline?: true | string;
        noBaseline?: boolean;
        updateBaseline?: string;
        vscodeProblems?: boolean;
        quiet?: boolean;
        summary?: boolean;
      }>();

      const quiet = Boolean(opts.quiet || opts.summary);

      const startDir = resolveDetectionStartDir(opts.chdir);
      const root = resolveCliRoot(opts.root, startDir);

      const configFile = opts.config
        ? path.isAbsolute(opts.config)
          ? path.normalize(opts.config)
          : path.resolve(root, opts.config)
        : undefined;

      let config;
      try {
        config = await loadConfig(root, configFile);
      } catch (e) {
        console.error(pc.red(`${sym.error} Config load failed: ${e}`));
        process.exit(2);
      }

      const failOn = (opts.failOn ?? config.failOn) as
        | "error"
        | "warning"
        | "none";
      if (!["error", "warning", "none"].includes(failOn)) {
        console.error(
          pc.red(`${sym.error} Invalid fail-on threshold: ${String(failOn)}`),
        );
        process.exit(2);
      }

      let baselinePath: string | null | undefined;
      if (opts.noBaseline) {
        baselinePath = null;
      } else if (opts.baseline !== undefined) {
        const f =
          opts.baseline === true || opts.baseline === ""
            ? ".envcheck-baseline.json"
            : opts.baseline;
        baselinePath = path.resolve(root, f);
      } else if (config.baselinePath) {
        baselinePath = path.resolve(root, config.baselinePath);
      }

      const report = await runCheck({
        cwd: root,
        config,
        configPath: configFile,
        skipSecrets: Boolean(opts.skipSecrets),
        noGitignore: Boolean(opts.includeGitignored),
        fixExample: Boolean(opts.fixExample),
        baselinePath,
        updateBaselinePath: opts.updateBaseline
          ? path.resolve(root, opts.updateBaseline)
          : undefined,
      });

      if (opts.updateBaseline) {
        const bp = path.resolve(root, opts.updateBaseline);
        console.log(
          pc.green(
            `${sym.ok} Updated baseline: ${path.relative(process.cwd(), bp) || bp}`,
          ),
        );
      }

      const exitCode = getExitCode(report, failOn);

      if (opts.json) {
        console.log(JSON.stringify(report, null, 2));
      } else if (opts.sarif) {
        console.log(JSON.stringify(reportToSarif(report), null, 2));
      } else if (quiet) {
        printQuietSummary(report, failOn, exitCode);
      } else {
        formatHuman(report, {
          showFixHints: config.showFixHints,
          displayRoots: config.roots,
          displayFallbackRoot: report.root,
        });
        if (opts.vscodeProblems) {
          printVscodeProblems(report, config.roots, report.root);
        }
      }

      const summaryPath = process.env.GITHUB_STEP_SUMMARY;
      if (summaryPath && !opts.json && !opts.sarif && !quiet) {
        const lines = [
          "## envcheck",
          "",
          `Errors: **${report.summary.errors}** · Warnings: **${report.summary.warnings}** · Infos: **${report.summary.infos}**`,
          "",
        ];
        const top = report.issues.slice(0, 30);
        for (const i of top) {
          lines.push(`- \`${i.code}\` (${i.severity}): ${i.message}`);
        }
        if (report.issues.length > 30) {
          lines.push(`- _…${report.issues.length - 30} more_`);
        }
        fs.appendFileSync(summaryPath, `${lines.join("\n")}\n`, "utf8");
      }

      process.exit(exitCode);
    } catch (e) {
      console.error(pc.red(`${sym.error} ${String(e)}`));
      process.exit(2);
    }
  });

program
  .command("ui")
  .alias("studio")
  .description(
    "Open the envcheck studio (local Nuxt UI) for the project at cwd or --root",
  )
  .option(
    "-C, --chdir <dir>",
    "Directory to start project root detection from (before -r/--root; default: ENV_CHECK_START_DIR, INIT_CWD, or cwd)",
  )
  .option(
    "-r, --root <dir>",
    "Project root (omit to auto-detect from cwd: package.json, nuxt.config.*, or .env.example)",
  )
  .option("-c, --config <file>", "Path to envcheck.config.ts")
  .option(
    "-p, --port <n>",
    "Local server port (default 8787)",
    (v) => Number(v),
    8787,
  )
  .option("--no-open", "Do not open a browser tab")
  .option(
    "--no-color",
    "Disable ANSI colors (NO_COLOR is also honored)",
  )
  .action(
    (uiOpts: {
      chdir?: string;
      root?: string;
      config?: string;
      port?: number;
      open?: boolean;
    }) => {
      const startDir = resolveDetectionStartDir(uiOpts.chdir);
      const root = resolveCliRoot(uiOpts.root, startDir);
      const studioDir = resolveStudioDir();
      if (!fs.existsSync(path.join(studioDir, "package.json"))) {
        console.error(
          pc.red(
            `${sym.error} Could not find @agusdac/envcheck-studio at ${studioDir}. Install dependencies from the repository root (bun install).`,
          ),
        );
        process.exit(2);
      }

      const configFile = uiOpts.config
        ? path.isAbsolute(uiOpts.config)
          ? path.normalize(uiOpts.config)
          : path.resolve(root, uiOpts.config)
        : undefined;

      const port =
        typeof uiOpts.port === "number" && Number.isFinite(uiOpts.port)
          ? uiOpts.port
          : 8787;
      const token = randomBytes(24).toString("hex");
      const builtEntry = path.join(studioDir, ".output", "server", "index.mjs");
      const useBuilt = fs.existsSync(builtEntry);

      const studioEnv = {
        ...process.env,
        ENV_CHECK_STUDIO_ROOT: root,
        ENV_CHECK_STUDIO_TOKEN: token,
        HOST: "127.0.0.1",
        PORT: String(port),
      };
      if (configFile) {
        (studioEnv as Record<string, string>).ENV_CHECK_STUDIO_CONFIG_PATH =
          configFile;
      }

      const url = `http://127.0.0.1:${port}/?token=${encodeURIComponent(token)}`;

      const nuxtCli = path.join(
        studioDir,
        "node_modules",
        "nuxt",
        "bin",
        "nuxt.mjs",
      );
      const child = useBuilt
        ? spawn(process.execPath, [builtEntry], {
          cwd: studioDir,
          env: studioEnv,
          stdio: "inherit",
        })
        : fs.existsSync(nuxtCli)
          ? spawn(process.execPath, [nuxtCli, "dev"], {
            cwd: studioDir,
            env: studioEnv,
            stdio: "inherit",
          })
          : spawn("bun", ["run", "dev"], {
            cwd: studioDir,
            env: studioEnv,
            stdio: "inherit",
          });

      const devMode = useBuilt
        ? "production build"
        : fs.existsSync(nuxtCli)
          ? "dev server (nuxt)"
          : "dev server (bun)";
      console.log(pc.green(`${sym.ok} envcheck studio — ${devMode}`));
      console.log(pc.dim(`  Project: ${root}`));
      console.log(pc.dim(`  Listening on http://127.0.0.1:${port} (localhost only)`));
      if (uiOpts.open !== false) {
        console.log(pc.dim(`  Opening browser…`));
        setTimeout(() => openBrowser(url), 2000);
      } else {
        console.log(pc.dim(`  Open: ${url}`));
      }
      console.log(pc.dim("  Press Ctrl+C to stop\n"));

      const forward = () => {
        child.kill("SIGINT");
      };
      process.on("SIGINT", forward);
      process.on("SIGTERM", forward);

      child.on("exit", (code, signal) => {
        process.off("SIGINT", forward);
        process.off("SIGTERM", forward);
        if (signal === "SIGINT") process.exit(0);
        process.exit(code ?? 1);
      });

      child.on("error", (err) => {
        console.error(pc.red(`${sym.error} ${String(err)}`));
        process.exit(2);
      });
    });

program
  .command("init")
  .description(
    "Create envcheck.config.ts with envFiles detected from the project root",
  )
  .option(
    "-C, --chdir <dir>",
    "Directory to start project root detection from (before -r/--root; default: ENV_CHECK_START_DIR, INIT_CWD, or cwd)",
  )
  .option(
    "-r, --root <dir>",
    "Project root (omit to auto-detect from cwd)",
  )
  .option("--force", "Overwrite an existing envcheck.config.ts")
  .option(
    "--no-color",
    "Disable ANSI colors (NO_COLOR is also honored)",
  )
  .action((initOpts: { chdir?: string; root?: string; force?: boolean }) => {
    const cwd = process.cwd();
    const startDir = resolveDetectionStartDir(initOpts.chdir);
    const root = resolveCliRoot(initOpts.root, startDir);
    const dest = path.join(root, "envcheck.config.ts");

    if (fs.existsSync(dest) && !initOpts.force) {
      console.error(
        pc.red(
          `${sym.error} ${dest} already exists. Use ${pc.bold("--force")} to overwrite.`,
        ),
      );
      process.exit(2);
    }

    const discovered = discoverEnvFilenamesAtRoot(root);
    const content = buildEnvCheckConfigTs({ envFiles: discovered });
    fs.writeFileSync(dest, content, "utf8");

    console.log(
      pc.green(
        `${sym.ok} Wrote ${path.relative(cwd, dest) || dest}`,
      ),
    );
    if (discovered.length) {
      console.log(
        pc.dim(`  Detected env files: ${discovered.join(", ")}`),
      );
    } else {
      console.log(
        pc.dim(
          "  No extra .env* files at project root; merged with built-in defaults.",
        ),
      );
    }
    console.log(
      pc.dim(
        "  Add @agusdac/envcheck-core as a devDependency so defineConfig resolves in your editor.",
      ),
    );
  });

program.parse();
