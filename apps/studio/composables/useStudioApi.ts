import { studioAuthHeaders } from "./useStudioToken";

export function useStudioApi() {
  const token = useStudioToken();

  function authOpts(): { headers?: Record<string, string> } {
    const h = studioAuthHeaders(token.value);
    return h ? { headers: h } : {};
  }

  async function loadConfig() {
    return await $fetch<StudioConfigResponse>("/api/config", {
      ...authOpts(),
    });
  }

  async function loadEnvState() {
    return await $fetch<StudioEnvStateResponse>("/api/env-state", {
      ...authOpts(),
    });
  }

  async function saveEnvFile(relativePath: string, entries: Record<string, string>) {
    return await $fetch<{ ok: boolean; warnings: string[] }>("/api/env-file", {
      method: "PUT",
      body: { relativePath, entries },
      ...authOpts(),
    });
  }

  async function runCheck(body: StudioCheckBody) {
    return await $fetch<StudioCheckResponse>("/api/check", {
      method: "POST",
      body,
      ...authOpts(),
    });
  }

  return { loadConfig, loadEnvState, saveEnvFile, runCheck, token };
}

export interface StudioConfigResponse {
  projectRoot: string;
  configFile: string | null;
  envFiles: string[];
  exampleFile: string;
  roots: string[];
  failOn: string;
  envTargets: { relativePath: string; exists: boolean; rootSub: string }[];
  examples: {
    relativePath: string;
    exists: boolean;
    rootSub: string;
  }[];
}

export interface StudioEnvStateResponse {
  envFiles: {
    relativePath: string;
    duplicateKeys: string[];
    entries: Record<string, string>;
  }[];
  examples: {
    relativePath: string;
    rootSub: string;
    entries: Record<string, string>;
  }[];
}

export interface StudioCheckBody {
  skipSecrets?: boolean;
  includeGitignored?: boolean;
  fixExample?: boolean;
  failOn?: string;
  noBaseline?: boolean;
  baseline?: string | true;
  updateBaseline?: string;
}

export interface StudioCheckResponse {
  report: {
    root: string;
    issues: Array<{
      code: string;
      severity: string;
      message: string;
      file?: string;
      line?: number;
      key?: string;
    }>;
    summary: { errors: number; warnings: number; infos: number };
    referencedKeys: string[];
    exampleKeys: string[];
    envKeys: string[];
    runtimeConfigKeys: string[];
  };
  exitCode: number;
  failOn: string;
}
