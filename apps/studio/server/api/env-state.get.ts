import path from "node:path";
import { defineEventHandler } from "h3";
import { collectEnvSnapshots, readExampleMap } from "@agusdac/envcheck-core";
import { requireStudioAuth, relativeToProject } from "../utils/studioServer";
import { loadStudioProjectConfig } from "../utils/loadStudio";

export default defineEventHandler(async (event) => {
  requireStudioAuth(event);
  const { projectRoot, config } = await loadStudioProjectConfig();

  const envFiles: {
    relativePath: string;
    duplicateKeys: string[];
    entries: Record<string, string>;
  }[] = [];

  for (const sub of config.roots) {
    const base = path.resolve(projectRoot, sub);
    for (const sn of collectEnvSnapshots(base, config)) {
      envFiles.push({
        relativePath: relativeToProject(projectRoot, sn.path),
        duplicateKeys: sn.duplicateKeys,
        entries: Object.fromEntries(sn.values),
      });
    }
  }

  const examples: {
    relativePath: string;
    rootSub: string;
    entries: Record<string, string>;
  }[] = [];
  const exampleDedup = new Map<string, (typeof examples)[0]>();
  for (const sub of config.roots) {
    const base = path.resolve(projectRoot, sub);
    const exampleMap = readExampleMap(base, config);
    const exampleRelative = relativeToProject(
      projectRoot,
      path.join(base, config.exampleFile),
    );
    exampleDedup.set(exampleRelative, {
      relativePath: exampleRelative,
      rootSub: sub,
      entries: Object.fromEntries(exampleMap),
    });
  }
  for (const row of exampleDedup.values()) examples.push(row);

  return {
    envFiles,
    examples,
  };
});
