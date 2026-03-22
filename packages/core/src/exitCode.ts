import type { Report } from "./types.js";

export function getExitCode(
  report: Report,
  failOn: "error" | "warning" | "none",
): number {
  if (failOn === "none") return 0;
  if (failOn === "error") return report.summary.errors > 0 ? 1 : 0;
  return report.summary.errors > 0 || report.summary.warnings > 0 ? 1 : 0;
}
