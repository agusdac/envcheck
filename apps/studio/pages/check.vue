<script setup lang="ts">
const api = useStudioApi();
const token = useStudioToken();
const {
  checkResult,
  checkError,
  skipSecrets,
  includeGitignored,
  fixExample,
  failOn,
  bumpEditorRefresh,
} = useStudioCheckState();

const busy = ref(false);
const meta = ref<{
  issueOrder: string[];
  fixHints: Record<string, string>;
} | null>(null);

onMounted(async () => {
  try {
    meta.value = await $fetch<{
      issueOrder: string[];
      fixHints: Record<string, string>;
    }>("/api/meta");
  } catch {
    meta.value = { issueOrder: [], fixHints: {} };
  }
});

async function runCheck() {
  checkError.value = null;
  if (!token.value) {
    checkError.value =
      "Missing session token. Start the studio with envcheck ui from your project directory.";
    return;
  }
  busy.value = true;
  try {
    checkResult.value = await api.runCheck({
      skipSecrets: skipSecrets.value,
      includeGitignored: includeGitignored.value,
      fixExample: fixExample.value,
      failOn: failOn.value || undefined,
    });
    bumpEditorRefresh();
  } catch (e) {
    checkError.value = String(e);
    checkResult.value = null;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="check-page">
    <section class="studio-panel check-card">
      <h1 class="check-card__title">Run envcheck</h1>
      <p class="check-card__lead">
        Execute checks against the project opened by the CLI. Options are
        remembered while you move between Editor and this page.
      </p>
      <div class="check-opts">
        <label class="chk"
          ><input v-model="skipSecrets" type="checkbox" /> Skip secrets</label
        >
        <label class="chk"
          ><input v-model="includeGitignored" type="checkbox" /> Include
          gitignored files in secret scan</label
        >
        <label class="chk"
          ><input v-model="fixExample" type="checkbox" /> Fix example (append
          missing keys)</label
        >
        <label class="chk failon"
          >Fail on
          <select v-model="failOn" class="studio-input studio-select-inline">
            <option value="">(use config)</option>
            <option value="error">error</option>
            <option value="warning">warning</option>
            <option value="none">none</option>
          </select>
        </label>
      </div>
      <button
        type="button"
        class="studio-btn studio-btn--primary"
        :disabled="busy || !token"
        @click="runCheck"
      >
        Run check
      </button>
      <p v-if="checkError" class="banner banner--err">{{ checkError }}</p>
    </section>

    <section v-if="meta" class="results">
      <h2 class="results__h">Results</h2>
      <ReportPanel
        :report="checkResult?.report ?? null"
        :issue-order="meta.issueOrder"
        :fix-hints="meta.fixHints"
        :exit-code="checkResult?.exitCode ?? null"
        :fail-on="checkResult?.failOn ?? null"
      />
    </section>
  </div>
</template>

<style scoped>
.check-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.check-card__title {
  margin: 0 0 0.35rem;
  font-size: 1.15rem;
}
.check-card__lead {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  color: var(--muted);
  line-height: 1.45;
}
.check-opts {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1rem;
  font-size: 0.875rem;
}
.chk {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.failon {
  flex-wrap: wrap;
  gap: 0.35rem;
}
.studio-select-inline {
  width: auto;
  max-width: 12rem;
}
.banner {
  margin: 0.75rem 0 0;
  padding: 0.65rem 1rem;
  border-radius: var(--radius);
  font-size: 0.9rem;
}
.banner--err {
  background: color-mix(in srgb, var(--err) 15%, var(--surface));
  color: var(--text);
}
.results__h {
  font-size: 1.05rem;
  margin: 0 0 0.5rem;
}
</style>
