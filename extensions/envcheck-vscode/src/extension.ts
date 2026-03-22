import fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";
import { findProjectRoot } from "./projectRoot.js";
import { runEnvcheckJson } from "./runner.js";
import type { Issue, IssueCode, Report } from "./types.js";
import { ISSUE_DISPLAY_ORDER } from "./types.js";

const DIAG_SOURCE = "envcheck";

function isEnvLikeDocument(doc: vscode.TextDocument): boolean {
  if (doc.uri.scheme !== "file") return false;
  const base = path.basename(doc.fileName);
  return base.startsWith(".env");
}

function severityForIssue(s: Issue["severity"]): vscode.DiagnosticSeverity {
  switch (s) {
    case "error":
      return vscode.DiagnosticSeverity.Error;
    case "warning":
      return vscode.DiagnosticSeverity.Warning;
    default:
      return vscode.DiagnosticSeverity.Information;
  }
}

function rangeForIssue(
  document: vscode.TextDocument | null,
  line1: number,
  column1?: number,
): vscode.Range {
  const lineIdx = Math.max(0, line1 - 1);
  if (document && lineIdx < document.lineCount) {
    const line = document.lineAt(lineIdx);
    if (column1 !== undefined && column1 > 0) {
      const col0 = Math.min(column1 - 1, line.text.length);
      return new vscode.Range(lineIdx, col0, lineIdx, line.text.length);
    }
    return line.range;
  }
  return new vscode.Range(lineIdx, 0, lineIdx, 1);
}

function groupIssuesByFile(report: Report): Map<string, Issue[]> {
  const map = new Map<string, Issue[]>();
  for (const issue of report.issues) {
    if (!issue.file || !issue.line) continue;
    const abs = path.normalize(issue.file);
    const list = map.get(abs) ?? [];
    list.push(issue);
    map.set(abs, list);
  }
  return map;
}

function syntheticExamplePath(reportRoot: string): string | null {
  const p = path.join(reportRoot, ".env.example");
  if (fs.existsSync(p)) return p;
  return null;
}

function attachFilelessIssues(
  report: Report,
  byFile: Map<string, Issue[]>,
): void {
  const example = syntheticExamplePath(report.root);
  if (!example) return;
  for (const issue of report.issues) {
    if (issue.file && issue.line) continue;
    if (
      issue.code === "usage.undocumented" ||
      issue.code === "usage.unused" ||
      issue.code === "env.missing_in_env"
    ) {
      const list = byFile.get(example) ?? [];
      list.push({ ...issue, file: example, line: 1, column: 1 });
      byFile.set(example, list);
    }
  }
}

function writeOutputChannel(channel: vscode.OutputChannel, report: Report): void {
  channel.clear();
  const { errors, warnings, infos } = report.summary;
  channel.appendLine(
    `envcheck — ${errors} errors · ${warnings} warnings · ${infos} infos`,
  );
  channel.appendLine(`root: ${report.root}`);
  channel.appendLine("");

  const byCode = new Map<string, Issue[]>();
  for (const i of report.issues) {
    const list = byCode.get(i.code) ?? [];
    list.push(i);
    byCode.set(i.code, list);
  }

  for (const code of ISSUE_DISPLAY_ORDER) {
    const list = byCode.get(code);
    if (!list?.length) continue;
    channel.appendLine(`▸ ${code}`);
    for (const i of list) {
      const loc =
        i.file && i.line
          ? ` · ${path.relative(report.root, i.file) || "."}:${i.line}`
          : "";
      const key = i.key ? ` [${i.key}]` : "";
      const mark =
        i.severity === "error" ? "✖" : i.severity === "warning" ? "⚠" : "ℹ";
      channel.appendLine(`  ${mark}${key} ${i.message}${loc}`);
    }
    channel.appendLine("");
  }

  const extra = [...byCode.keys()].filter(
    (c) => !(ISSUE_DISPLAY_ORDER as readonly string[]).includes(c),
  );
  for (const code of extra) {
    const list = byCode.get(code)!;
    channel.appendLine(`▸ ${code}`);
    for (const i of list) {
      channel.appendLine(`  ${i.message}`);
    }
    channel.appendLine("");
  }

  if (report.issues.length === 0) {
    channel.appendLine("No issues found.");
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const diagnostics =
    vscode.languages.createDiagnosticCollection(DIAG_SOURCE);
  const output = vscode.window.createOutputChannel("envcheck");

  const debouncers = new Map<string, NodeJS.Timeout>();

  async function runForWorkspace(
    folder: vscode.WorkspaceFolder,
    hintPath?: string,
    options?: { silent?: boolean },
  ): Promise<void> {
    const silent = options?.silent ?? false;
    const cfg = vscode.workspace.getConfiguration("envcheck", folder.uri);
    const executable = cfg.get<string>("executable", "");
    const skipSecrets = cfg.get<boolean>("skipSecrets", true);
    const extraArgs = cfg.get<string[]>("checkArgs", []) ?? [];
    const settingRoot = cfg.get<string>("projectRoot", "").trim();

    const startDir = hintPath
      ? path.dirname(hintPath)
      : folder.uri.fsPath;
    const detected =
      settingRoot.length > 0
        ? path.resolve(folder.uri.fsPath, settingRoot)
        : findProjectRoot(startDir) ?? folder.uri.fsPath;

    const { report, stderr, exitCode } = await runEnvcheckJson({
      workspaceFolder: folder.uri.fsPath,
      projectRoot: detected,
      executableSetting: executable,
      skipSecrets,
      extraArgs,
    });

    diagnostics.clear();

    if (!report) {
      if (!silent) {
        output.show(true);
        output.appendLine("envcheck failed to produce JSON.");
        if (stderr) output.appendLine(stderr);
        if (exitCode !== null && exitCode !== 0) {
          output.appendLine(`(exit ${exitCode})`);
        }
        void vscode.window.showErrorMessage(
          "envcheck: no report (see Envcheck output)",
        );
      }
      return;
    }

    if (!silent) {
      writeOutputChannel(output, report);
    }

    const byFile = groupIssuesByFile(report);
    attachFilelessIssues(report, byFile);

    for (const [abs, issues] of byFile) {
      const uri = vscode.Uri.file(abs);
      const open = vscode.workspace.textDocuments.find(
        (d) => d.uri.fsPath === abs,
      );
      const diags: vscode.Diagnostic[] = issues.map((issue) => {
        const r = rangeForIssue(open ?? null, issue.line!, issue.column);
        const d = new vscode.Diagnostic(
          r,
          issue.message,
          severityForIssue(issue.severity),
        );
        d.source = DIAG_SOURCE;
        d.code = issue.code;
        return d;
      });
      diagnostics.set(uri, diags);
    }

    if (!silent) {
      const msg =
        report.summary.errors || report.summary.warnings
          ? `envcheck: ${report.summary.errors} errors, ${report.summary.warnings} warnings (${report.summary.infos} infos)`
          : "envcheck: no issues";
      const level =
        report.summary.errors > 0
          ? "error"
          : report.summary.warnings > 0
            ? "warning"
            : "info";
      if (level === "error") {
        void vscode.window.showErrorMessage(msg, "Show output").then((s) => {
          if (s === "Show output") output.show(true);
        });
      } else if (level === "warning") {
        void vscode.window.showWarningMessage(msg, "Show output").then((s) => {
          if (s === "Show output") output.show(true);
        });
      }
    }
  }

  function scheduleSaveRun(doc: vscode.TextDocument): void {
    if (!isEnvLikeDocument(doc)) return;
    const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
    if (!folder) return;
    const cfg = vscode.workspace.getConfiguration("envcheck", folder.uri);
    if (!cfg.get<boolean>("runOnSave", true)) return;
    const ms = cfg.get<number>("debounceMs", 400);
    const key = folder.uri.toString();
    const prev = debouncers.get(key);
    if (prev) clearTimeout(prev);
    const t = setTimeout(() => {
      debouncers.delete(key);
      void runForWorkspace(folder, doc.fileName, { silent: true });
    }, Math.max(0, ms));
    debouncers.set(key, t);
  }

  context.subscriptions.push(
    diagnostics,
    output,
    vscode.commands.registerCommand("envcheck.runCheck", async () => {
      const editor = vscode.window.activeTextEditor;
      const doc = editor?.document;
      const folder =
        (doc && vscode.workspace.getWorkspaceFolder(doc.uri)) ??
        vscode.workspace.workspaceFolders?.[0];
      if (!folder) {
        void vscode.window.showWarningMessage("envcheck: open a workspace folder.");
        return;
      }
      await runForWorkspace(folder, doc?.fileName);
    }),
    vscode.commands.registerCommand("envcheck.runCheckWorkspace", async () => {
      const folders = vscode.workspace.workspaceFolders;
      if (!folders?.length) {
        void vscode.window.showWarningMessage("envcheck: no workspace folders.");
        return;
      }
      for (const f of folders) {
        await runForWorkspace(f);
      }
    }),
    vscode.commands.registerCommand("envcheck.showOutput", () => {
      output.show(true);
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      scheduleSaveRun(doc);
    }),
    vscode.languages.registerCodeActionsProvider(
      [{ pattern: "**/.env*" }, { pattern: "**/env.schema.ts" }],
      new EnvcheckCodeActionProvider(),
      {
        providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
      },
    ),
  );
}

class EnvcheckCodeActionProvider implements vscode.CodeActionProvider {
  provideCodeActions(
    document: vscode.TextDocument,
    _range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext,
  ): vscode.CodeAction[] {
    const out: vscode.CodeAction[] = [];
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!folder) return out;

    const root = folder.uri.fsPath;
    const schemaPath = path.join(root, "env.schema.ts");
    const hasSchema = fs.existsSync(schemaPath);
    const examplePath = path.join(root, ".env.example");
    const hasExample = fs.existsSync(examplePath);

    for (const d of context.diagnostics) {
      if (d.source !== DIAG_SOURCE) continue;
      const codeStr =
        typeof d.code === "string" || typeof d.code === "number"
          ? String(d.code)
          : (d.code as { value: string })?.value;

      if (
        hasSchema &&
        (codeStr === "schema.invalid_value" ||
          codeStr === "schema.missing_required" ||
          codeStr === "schema.unknown_key")
      ) {
        const act = new vscode.CodeAction(
          "Open env.schema.ts",
          vscode.CodeActionKind.QuickFix,
        );
        act.diagnostics = [d];
        act.command = {
          command: "vscode.open",
          title: "Open",
          arguments: [vscode.Uri.file(schemaPath)],
        };
        out.push(act);
      }

      if (
        hasExample &&
        (codeStr === "usage.undocumented" || codeStr === "env.missing_in_env")
      ) {
        const act = new vscode.CodeAction(
          "Open .env.example",
          vscode.CodeActionKind.QuickFix,
        );
        act.diagnostics = [d];
        act.command = {
          command: "vscode.open",
          title: "Open",
          arguments: [vscode.Uri.file(examplePath)],
        };
        out.push(act);
      }
    }

    return out;
  }
}

export function deactivate(): void {
  /* diagnostics disposed via context */
}
