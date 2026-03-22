import type { StudioCheckResponse } from "~/composables/useStudioApi";

export function useStudioCheckState() {
  const checkResult = useState<StudioCheckResponse | null>(
    "studio-check-result",
    () => null,
  );
  const checkError = useState<string | null>("studio-check-error", () => null);
  const skipSecrets = useState("studio-check-skip-secrets", () => false);
  const includeGitignored = useState(
    "studio-check-include-gitignored",
    () => false,
  );
  const fixExample = useState("studio-check-fix-example", () => false);
  const failOn = useState("studio-check-fail-on", () => "");
  /** Incremented after a successful check so the editor page can reload env state from disk. */
  const editorRefreshTick = useState("studio-editor-refresh-tick", () => 0);

  function bumpEditorRefresh() {
    editorRefreshTick.value += 1;
  }

  return {
    checkResult,
    checkError,
    skipSecrets,
    includeGitignored,
    fixExample,
    failOn,
    editorRefreshTick,
    bumpEditorRefresh,
  };
}
