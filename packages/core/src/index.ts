export type {
  EnvCheckConfig,
  Issue,
  IssueCode,
  Report,
  Severity,
} from "./types.js";
export { defineConfig, loadConfig } from "./config.js";
export { defaultConfig } from "./defaultConfig.js";
export { runCheck, type RunCheckOptions } from "./runCheck.js";
export { getExitCode } from "./exitCode.js";
export { reportToSarif } from "./sarif.js";
export { parseDotenv, parseDotenvDetailed } from "./parseDotenv.js";
export {
  findProjectRoot,
  getGitWorkTreeRoot,
  resolveExplicitRoot,
} from "./projectRoot.js";
export { relativizePathWithRoots } from "./displayPath.js";
export {
  baselineKeyForIssue,
  filterIssuesByBaseline,
  issuesToBaselineEntries,
  loadBaseline,
  mergeBaselineFile,
  parseBaselineFile,
  writeBaselineFile,
  type BaselineEntry,
  type BaselineFile,
} from "./baseline.js";
export {
  buildEnvCheckConfigTs,
  discoverEnvFilenamesAtRoot,
  type InitConfigFileOptions,
} from "./initConfig.js";
export { FIX_HINTS, ISSUE_DISPLAY_ORDER } from "./fixHints.js";
export {
  writeDotenvFileFromEntries,
  formatDotenvValue,
  type WriteDotenvFileResult,
} from "./writeDotenvFile.js";
export {
  collectEnvSnapshots,
  exampleKeys,
  readExampleMap,
  unionKeys,
  type EnvFileSnapshot,
} from "./envCollect.js";
