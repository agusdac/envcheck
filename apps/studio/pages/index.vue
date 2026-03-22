<script setup lang="ts">
import type {
  StudioConfigResponse,
  StudioEnvStateResponse,
} from "~/composables/useStudioApi";

const api = useStudioApi();
const token = useStudioToken();
const { editorRefreshTick } = useStudioCheckState();

const cfg = ref<StudioConfigResponse | null>(null);
const state = ref<StudioEnvStateResponse | null>(null);

const loadError = ref<string | null>(null);
const busy = ref(false);
const saveMsg = ref<string | null>(null);

const selectedEnvPath = ref("");
const selectedExamplePath = ref("");
const envDrafts = reactive<Record<string, Record<string, string>>>({});
const exampleDrafts = reactive<Record<string, Record<string, string>>>({});
const filterQ = ref("");

const pendingEnvKey = ref("");
const pendingEnvValue = ref("");
const pendingExKey = ref("");
const pendingExValue = ref("");

function preferredEnvPath(
  targets: { relativePath: string }[],
): string {
  const exact = targets.find((t) => t.relativePath === ".env");
  if (exact) return exact.relativePath;
  const nested = targets.find((t) => t.relativePath.endsWith("/.env"));
  if (nested) return nested.relativePath;
  return targets[0]?.relativePath ?? "";
}

/** Replace draft maps from server state so new env files and keys stay in sync with disk. */
function replaceDraftsFromConfigAndState() {
  const c = cfg.value;
  const s = state.value;
  if (!c || !s) return;

  const nextEnv: Record<string, Record<string, string>> = {};
  const nextEx: Record<string, Record<string, string>> = {};

  for (const ef of s.envFiles) {
    nextEnv[ef.relativePath] = { ...ef.entries };
  }
  for (const t of c.envTargets) {
    if (!nextEnv[t.relativePath]) nextEnv[t.relativePath] = {};
  }

  for (const ex of s.examples) {
    nextEx[ex.relativePath] = { ...ex.entries };
  }
  for (const t of c.examples) {
    if (!nextEx[t.relativePath]) nextEx[t.relativePath] = {};
  }

  for (const k of Object.keys(envDrafts)) delete envDrafts[k];
  Object.assign(envDrafts, nextEnv);

  for (const k of Object.keys(exampleDrafts)) delete exampleDrafts[k];
  Object.assign(exampleDrafts, nextEx);

  if (!selectedEnvPath.value || !(selectedEnvPath.value in envDrafts)) {
    selectedEnvPath.value = preferredEnvPath(c.envTargets);
  }
  if (
    !selectedExamplePath.value ||
    !(selectedExamplePath.value in exampleDrafts)
  ) {
    selectedExamplePath.value = c.examples[0]?.relativePath ?? "";
  }
}

async function refresh() {
  loadError.value = null;
  saveMsg.value = null;
  if (!token.value) {
    loadError.value =
      "Missing session token. Start the studio with envcheck ui from your project directory.";
    return;
  }
  busy.value = true;
  try {
    const [c, s] = await Promise.all([api.loadConfig(), api.loadEnvState()]);
    cfg.value = c;
    state.value = s;
    replaceDraftsFromConfigAndState();
  } catch (e) {
    loadError.value = String(e);
  } finally {
    busy.value = false;
  }
}

watch(token, () => {
  void refresh();
});

watch(editorRefreshTick, () => {
  void refresh();
});

onMounted(() => {
  void refresh();
});

function ensureEnvDraft(pathKey: string) {
  if (!pathKey) return;
  if (!envDrafts[pathKey]) envDrafts[pathKey] = {};
}

function ensureExampleDraft(pathKey: string) {
  if (!pathKey) return;
  if (!exampleDrafts[pathKey]) exampleDrafts[pathKey] = {};
}

watch(selectedEnvPath, (p) => ensureEnvDraft(p), { immediate: true });
watch(selectedExamplePath, (p) => ensureExampleDraft(p), {
  immediate: true,
});

const currentEnvTarget = computed(() => {
  const c = cfg.value;
  const p = selectedEnvPath.value;
  if (!c || !p) return null;
  return c.envTargets.find((t) => t.relativePath === p) ?? null;
});

const currentExampleTarget = computed(() => {
  const c = cfg.value;
  const p = selectedExamplePath.value;
  if (!c || !p) return null;
  return c.examples.find((t) => t.relativePath === p) ?? null;
});

const currentEnvEntries = computed(() => {
  const p = selectedEnvPath.value;
  if (!p) return {};
  return envDrafts[p] ?? {};
});

const currentExampleDraft = computed(() => {
  const p = selectedExamplePath.value;
  if (!p) return {};
  return exampleDrafts[p] ?? {};
});

const envKeysSorted = computed(() => {
  const entries = currentEnvEntries.value;
  const q = filterQ.value.trim().toLowerCase();
  let keys = Object.keys(entries).sort((a, b) => a.localeCompare(b));
  if (q) keys = keys.filter((k) => k.toLowerCase().includes(q));
  return keys;
});

const exampleKeysSorted = computed(() => {
  const q = filterQ.value.trim().toLowerCase();
  let keys = Object.keys(currentExampleDraft.value).sort((a, b) =>
    a.localeCompare(b),
  );
  if (q) keys = keys.filter((k) => k.toLowerCase().includes(q));
  return keys;
});

function rowClass(key: string, side: "env" | "ex") {
  const inEnv = key in currentEnvEntries.value;
  const inEx = key in currentExampleDraft.value;
  if (side === "env" && inEnv && !inEx) return "row--warn";
  if (side === "ex" && inEx && !inEnv) return "row--warn";
  return "";
}

function commitPendingEnvToDrafts() {
  const p = selectedEnvPath.value;
  const raw = pendingEnvKey.value.trim();
  if (!p || !raw) return;
  const key = raw.toUpperCase();
  if (!envDrafts[p]) envDrafts[p] = {};
  envDrafts[p]![key] = pendingEnvValue.value;
  pendingEnvKey.value = "";
  pendingEnvValue.value = "";
}

function commitPendingExToDrafts() {
  const p = selectedExamplePath.value;
  const raw = pendingExKey.value.trim();
  if (!p || !raw) return;
  const key = raw.toUpperCase();
  if (!exampleDrafts[p]) exampleDrafts[p] = {};
  exampleDrafts[p]![key] = pendingExValue.value;
  pendingExKey.value = "";
  pendingExValue.value = "";
}

function buildEnvPayload(): Record<string, string> {
  const p = selectedEnvPath.value;
  if (!p) return {};
  const raw = pendingEnvKey.value.trim();
  const base = { ...(envDrafts[p] ?? {}) };
  if (raw) {
    base[raw.toUpperCase()] = pendingEnvValue.value;
  }
  return base;
}

function buildExamplePayload(): Record<string, string> {
  const p = selectedExamplePath.value;
  if (!p) return {};
  const raw = pendingExKey.value.trim();
  const base = { ...(exampleDrafts[p] ?? {}) };
  if (raw) {
    base[raw.toUpperCase()] = pendingExValue.value;
  }
  return base;
}

async function saveEnv() {
  const p = selectedEnvPath.value;
  if (!p || !token.value) return;
  saveMsg.value = null;
  busy.value = true;
  try {
    const res = await api.saveEnvFile(p, buildEnvPayload());
    pendingEnvKey.value = "";
    pendingEnvValue.value = "";
    saveMsg.value = res.warnings.length
      ? `Saved with warnings: ${res.warnings.join("; ")}`
      : "Saved env file.";
    await refresh();
  } catch (e) {
    saveMsg.value = String(e);
  } finally {
    busy.value = false;
  }
}

async function saveExample() {
  const rel = selectedExamplePath.value;
  if (!rel || !token.value) return;
  saveMsg.value = null;
  busy.value = true;
  try {
    const res = await api.saveEnvFile(rel, buildExamplePayload());
    pendingExKey.value = "";
    pendingExValue.value = "";
    saveMsg.value = res.warnings.length
      ? `Saved with warnings: ${res.warnings.join("; ")}`
      : "Saved .env.example.";
    await refresh();
  } catch (e) {
    saveMsg.value = String(e);
  } finally {
    busy.value = false;
  }
}

function removeKey(side: "env" | "ex", key: string) {
  if (!window.confirm(`Remove ${key}?`)) return;
  if (side === "env") {
    const p = selectedEnvPath.value;
    if (!p || !envDrafts[p]) return;
    const next = { ...envDrafts[p] };
    delete next[key];
    envDrafts[p] = next;
  } else {
    const p = selectedExamplePath.value;
    if (!p || !exampleDrafts[p]) return;
    const next = { ...exampleDrafts[p] };
    delete next[key];
    exampleDrafts[p] = next;
  }
}

function clearPendingEnv() {
  pendingEnvKey.value = "";
  pendingEnvValue.value = "";
}

function clearPendingEx() {
  pendingExKey.value = "";
  pendingExValue.value = "";
}
</script>

<template>
  <div class="page">
    <p v-if="loadError" class="banner banner--err">{{ loadError }}</p>
    <p v-else-if="saveMsg" class="banner banner--ok">{{ saveMsg }}</p>

    <section v-if="cfg" class="intro studio-panel">
      <p class="intro__path">
        <strong>Project</strong>
        <code>{{ cfg.projectRoot }}</code>
      </p>
      <button
        type="button"
        class="studio-btn"
        :disabled="busy"
        @click="refresh"
      >
        Reload
      </button>
    </section>

    <p
      v-if="cfg && cfg.roots.length > 1 && !loadError"
      class="banner banner--muted"
    >
      Multiple <code>roots</code> in config: use the file menus to pick each
      <code>.env.example</code> and env file.
    </p>

    <template v-if="cfg && !loadError">
      <div class="filter-bar studio-panel">
        <label class="filter-bar__label" for="key-filter">Filter keys</label>
        <input
          id="key-filter"
          v-model="filterQ"
          type="search"
          class="studio-input filter-bar__input"
          placeholder="Filter by variable name…"
          aria-label="Filter keys"
        />
      </div>

      <div class="columns">
        <section class="col studio-panel">
          <div class="col-head">
            <div class="col-head__title-row">
              <h2 class="col-head__h">Environment file</h2>
              <span
                v-if="currentEnvTarget && !currentEnvTarget.exists"
                class="pill"
                >New on disk after save</span
              >
            </div>
            <select
              v-model="selectedEnvPath"
              class="studio-select"
              aria-label="Active env file"
            >
              <option
                v-for="t in cfg.envTargets"
                :key="t.relativePath"
                :value="t.relativePath"
              >
                {{ t.relativePath }}{{ t.exists ? "" : " (not created yet)" }}
              </option>
            </select>
          </div>
          <div class="col-actions">
            <button
              type="button"
              class="studio-btn studio-btn--primary"
              :disabled="busy"
              @click="saveEnv"
            >
              Save file
            </button>
          </div>
          <div class="rows">
            <div
              v-for="key in envKeysSorted"
              :key="key"
              class="kv"
              :class="rowClass(key, 'env')"
            >
              <label class="kv__k">{{ key }}</label>
              <input
                v-model="envDrafts[selectedEnvPath]![key]"
                class="studio-input kv__v"
                :name="'env-' + key"
                autocomplete="off"
              />
              <button
                type="button"
                class="studio-btn kv__rm"
                aria-label="Remove key"
                @click="removeKey('env', key)"
              >
                ×
              </button>
            </div>
            <p v-if="!envKeysSorted.length" class="empty">
              No keys yet — use the row below or save with a new key.
            </p>
            <div class="kv kv--draft" aria-label="Add new variable">
              <input
                v-model="pendingEnvKey"
                class="studio-input kv__k kv__k--input"
                placeholder="NEW_KEY"
                autocomplete="off"
                aria-label="New variable name"
                @keydown.enter.prevent="commitPendingEnvToDrafts"
              />
              <input
                v-model="pendingEnvValue"
                class="studio-input kv__v"
                placeholder="value (optional)"
                autocomplete="off"
                aria-label="New variable value"
                @keydown.enter.prevent="commitPendingEnvToDrafts"
              />
              <div class="kv__draft-actions">
                <button
                  type="button"
                  class="studio-btn studio-btn--sm"
                  @click="commitPendingEnvToDrafts"
                >
                  Add
                </button>
                <button
                  type="button"
                  class="studio-btn studio-btn--sm"
                  @click="clearPendingEnv"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </section>

        <section class="col studio-panel">
          <div class="col-head">
            <div class="col-head__title-row">
              <h2 class="col-head__h">.env.example</h2>
              <span
                v-if="currentExampleTarget && !currentExampleTarget.exists"
                class="pill"
                >New on disk after save</span
              >
            </div>
            <select
              v-if="cfg.examples.length > 1"
              v-model="selectedExamplePath"
              class="studio-select"
              aria-label="Active example file"
            >
              <option
                v-for="t in cfg.examples"
                :key="t.relativePath"
                :value="t.relativePath"
              >
                {{ t.relativePath }}{{ t.exists ? "" : " (not created yet)" }}
              </option>
            </select>
            <div v-else class="picker-display" aria-hidden="true">
              {{ selectedExamplePath }}
            </div>
          </div>
          <div class="col-actions">
            <button
              type="button"
              class="studio-btn studio-btn--primary"
              :disabled="busy"
              @click="saveExample"
            >
              Save example
            </button>
          </div>
          <div class="rows">
            <div
              v-for="key in exampleKeysSorted"
              :key="key"
              class="kv"
              :class="rowClass(key, 'ex')"
            >
              <label class="kv__k">{{ key }}</label>
              <input
                v-model="exampleDrafts[selectedExamplePath]![key]"
                class="studio-input kv__v"
                :name="'ex-' + key"
                autocomplete="off"
              />
              <button
                type="button"
                class="studio-btn kv__rm"
                aria-label="Remove key"
                @click="removeKey('ex', key)"
              >
                ×
              </button>
            </div>
            <p v-if="!exampleKeysSorted.length" class="empty">
              No example keys — use the row below or save with a new key.
            </p>
            <div class="kv kv--draft" aria-label="Add example variable">
              <input
                v-model="pendingExKey"
                class="studio-input kv__k kv__k--input"
                placeholder="NEW_KEY"
                autocomplete="off"
                aria-label="New example key name"
                @keydown.enter.prevent="commitPendingExToDrafts"
              />
              <input
                v-model="pendingExValue"
                class="studio-input kv__v"
                placeholder="placeholder value"
                autocomplete="off"
                aria-label="New example value"
                @keydown.enter.prevent="commitPendingExToDrafts"
              />
              <div class="kv__draft-actions">
                <button
                  type="button"
                  class="studio-btn studio-btn--sm"
                  @click="commitPendingExToDrafts"
                >
                  Add
                </button>
                <button
                  type="button"
                  class="studio-btn studio-btn--sm"
                  @click="clearPendingEx"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.banner {
  margin: 0;
  padding: 0.65rem 1rem;
  border-radius: var(--radius);
  font-size: 0.9rem;
}
.banner--err {
  background: color-mix(in srgb, var(--err) 15%, var(--surface));
  color: var(--text);
}
.banner--ok {
  background: color-mix(in srgb, var(--ok) 12%, var(--surface));
  color: var(--text);
}
.banner--muted {
  background: var(--surface-2);
  color: var(--muted);
  border: 1px solid var(--border);
}
.banner--muted code {
  font-size: 0.85em;
}
.intro {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
.intro__path {
  margin: 0;
  flex: 1;
  font-size: 0.9rem;
}
.intro__path code {
  display: block;
  margin-top: 0.25rem;
  word-break: break-all;
  font-size: 0.8rem;
}
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
}
.filter-bar__label {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.filter-bar__input {
  flex: 1 1 220px;
  min-width: 0;
  max-width: 28rem;
}
.columns {
  display: grid;
  gap: 1rem;
  align-items: stretch;
}
@media (min-width: 900px) {
  .columns {
    grid-template-columns: 1fr 1fr;
  }
}
.col {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
}
.col-head {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.col-head__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-height: 1.5rem;
}
.col-head__h {
  margin: 0;
  font-size: 1rem;
}
.pill {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.2rem 0.45rem;
  border-radius: 6px;
  background: color-mix(in srgb, var(--warn) 22%, transparent);
  color: var(--warn);
}
.picker-display {
  display: flex;
  align-items: center;
  min-height: 2.5rem;
  padding: 0.45rem 0.65rem;
  font-family: ui-monospace, monospace;
  font-size: 0.8rem;
  font-weight: 600;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--muted);
}
.col-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.rows {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  flex: 1;
}
.kv {
  display: grid;
  grid-template-columns: minmax(96px, 0.32fr) 1fr auto;
  gap: 0.35rem;
  align-items: center;
  padding: 0.35rem 0.5rem;
  border-radius: 8px;
  background: var(--surface-2);
  border: 1px solid transparent;
}
.kv--draft {
  border-style: dashed;
  border-color: var(--border);
  background: color-mix(in srgb, var(--surface-2) 85%, var(--accent));
}
@media (max-width: 600px) {
  .kv {
    grid-template-columns: 1fr;
  }
  .kv__rm,
  .kv__draft-actions {
    justify-self: end;
  }
}
.kv--warn {
  border-color: color-mix(in srgb, var(--warn) 45%, transparent);
}
.kv__k {
  font-family: ui-monospace, monospace;
  font-size: 0.78rem;
  font-weight: 700;
  word-break: break-all;
}
.kv__k--input {
  font-weight: 600;
}
.kv__v {
  min-width: 0;
}
.kv__rm {
  padding: 0.25rem 0.5rem;
  min-width: 2rem;
}
.kv__draft-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  justify-content: flex-end;
}
.empty {
  margin: 0;
  color: var(--muted);
  font-size: 0.875rem;
}
</style>
