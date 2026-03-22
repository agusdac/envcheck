import fs from "node:fs";
import path from "node:path";
import { defineEventHandler } from "h3";
import { requireStudioAuth, relativeToProject } from "../utils/studioServer";
import { loadStudioProjectConfig } from "../utils/loadStudio";

export default defineEventHandler(async (event) => {
  requireStudioAuth(event);
  const { projectRoot, config, configFile } = await loadStudioProjectConfig();

  const envTargets: {
    relativePath: string;
    exists: boolean;
    rootSub: string;
  }[] = [];

  for (const sub of config.roots) {
    const base = path.resolve(projectRoot, sub);
    for (const rel of config.envFiles) {
      const abs = path.normalize(path.resolve(base, rel));
      const relToProj = relativeToProject(projectRoot, abs);
      envTargets.push({
        relativePath: relToProj,
        exists: fs.existsSync(abs),
        rootSub: sub,
      });
    }
  }

  const envDedup = new Map<string, (typeof envTargets)[0]>();
  for (const row of envTargets) {
    envDedup.set(row.relativePath, row);
  }

  const exampleRows: {
    relativePath: string;
    exists: boolean;
    rootSub: string;
  }[] = [];
  const exampleDedup = new Map<string, (typeof exampleRows)[0]>();
  for (const sub of config.roots) {
    const exBase = path.resolve(projectRoot, sub);
    const exAbs = path.normalize(path.resolve(exBase, config.exampleFile));
    const relToProj = relativeToProject(projectRoot, exAbs);
    const row = {
      relativePath: relToProj,
      exists: fs.existsSync(exAbs),
      rootSub: sub,
    };
    exampleDedup.set(relToProj, row);
  }
  for (const row of exampleDedup.values()) exampleRows.push(row);

  return {
    projectRoot,
    configFile: configFile
      ? relativeToProject(projectRoot, configFile)
      : null,
    envFiles: config.envFiles,
    exampleFile: config.exampleFile,
    roots: config.roots,
    failOn: config.failOn,
    envTargets: [...envDedup.values()],
    examples: exampleRows,
  };
});
