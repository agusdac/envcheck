import path from "node:path";
import { createError } from "h3";
import { loadConfig, type EnvCheckConfig } from "@agusdac/envcheck-core";
import { getStudioRoot } from "./studioServer";

export async function loadStudioProjectConfig(): Promise<{
  projectRoot: string;
  config: EnvCheckConfig;
  configFile?: string;
}> {
  const pr = getStudioRoot();
  if (!pr) {
    throw createError({
      statusCode: 503,
      statusMessage: "Studio root not set",
    });
  }
  const rawConfigPath = process.env.ENV_CHECK_STUDIO_CONFIG_PATH?.trim();
  const configFile = rawConfigPath
    ? path.isAbsolute(rawConfigPath)
      ? path.normalize(rawConfigPath)
      : path.resolve(pr, rawConfigPath)
    : undefined;
  const config = await loadConfig(pr, configFile);
  return { projectRoot: pr, config, configFile };
}
