import path from "node:path";
import { createError, defineEventHandler, readBody } from "h3";
import { getExitCode, runCheck, type Report } from "@agusdac/envcheck-core";
import { requireStudioAuth } from "../utils/studioServer";
import { loadStudioProjectConfig } from "../utils/loadStudio";

export default defineEventHandler(async (event) => {
  requireStudioAuth(event);
  const { projectRoot, config, configFile } = await loadStudioProjectConfig();

  const body = await readBody<{
    skipSecrets?: boolean;
    includeGitignored?: boolean;
    fixExample?: boolean;
    failOn?: string;
    noBaseline?: boolean;
    baseline?: string | true;
    updateBaseline?: string;
  }>(event);

  const failOn = (body?.failOn ?? config.failOn) as
    | "error"
    | "warning"
    | "none";
  if (!["error", "warning", "none"].includes(failOn)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid failOn",
    });
  }

  let baselinePath: string | null | undefined;
  if (body?.noBaseline) {
    baselinePath = null;
  } else if (body?.baseline !== undefined) {
    const f =
      body.baseline === true || body.baseline === ""
        ? ".envcheck-baseline.json"
        : body.baseline;
    baselinePath = path.resolve(projectRoot, f);
  } else if (config.baselinePath) {
    baselinePath = path.resolve(projectRoot, config.baselinePath);
  }

  const report: Report = await runCheck({
    cwd: projectRoot,
    config,
    configPath: configFile,
    skipSecrets: Boolean(body?.skipSecrets),
    noGitignore: Boolean(body?.includeGitignored),
    fixExample: Boolean(body?.fixExample),
    baselinePath,
    updateBaselinePath: body?.updateBaseline
      ? path.resolve(projectRoot, body.updateBaseline)
      : undefined,
  });

  const exitCode = getExitCode(report, failOn);

  return {
    report,
    exitCode,
    failOn,
  };
});
