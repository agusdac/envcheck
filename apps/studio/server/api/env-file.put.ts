import fs from "node:fs";
import { createError, defineEventHandler, readBody } from "h3";
import { writeDotenvFileFromEntries } from "@agusdac/envcheck-core";
import { requireStudioAuth, assertWritablePath } from "../utils/studioServer";
import { loadStudioProjectConfig } from "../utils/loadStudio";

export default defineEventHandler(async (event) => {
  requireStudioAuth(event);
  const { projectRoot, config } = await loadStudioProjectConfig();

  const body = await readBody<{
    relativePath?: string;
    entries?: Record<string, string>;
  }>(event);

  if (!body?.relativePath || typeof body.relativePath !== "string") {
    throw createError({
      statusCode: 400,
      statusMessage: "relativePath required",
    });
  }
  if (!body.entries || typeof body.entries !== "object") {
    throw createError({
      statusCode: 400,
      statusMessage: "entries object required",
    });
  }

  const abs = assertWritablePath(projectRoot, config, body.relativePath);
  const prev = fs.existsSync(abs) ? fs.readFileSync(abs, "utf8") : undefined;
  const map = new Map(Object.entries(body.entries));
  const { body: next, result } = writeDotenvFileFromEntries(prev, map);
  fs.writeFileSync(abs, next, "utf8");

  return { ok: true as const, warnings: result.warnings };
});
