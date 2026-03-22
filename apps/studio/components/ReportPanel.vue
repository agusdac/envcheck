<script setup lang="ts">
import type { StudioCheckResponse } from "~/composables/useStudioApi";

type ReportIssue = StudioCheckResponse["report"]["issues"][number];

const props = defineProps<{
  report: StudioCheckResponse["report"] | null;
  issueOrder: string[];
  fixHints: Record<string, string>;
  exitCode?: number | null;
  failOn?: string | null;
}>();

const expanded = ref<Set<string>>(new Set());

function toggle(code: string) {
  const s = new Set(expanded.value);
  if (s.has(code)) s.delete(code);
  else s.add(code);
  expanded.value = s;
}

const grouped = computed(() => {
  const r = props.report;
  if (!r) return new Map<string, ReportIssue[]>();
  const m = new Map<string, ReportIssue[]>();
  for (const i of r.issues) {
    const list = m.get(i.code) ?? [];
    list.push(i);
    m.set(i.code, list);
  }
  return m;
});

const orderedCodes = computed(() => {
  const m = grouped.value;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of props.issueOrder) {
    if (m.has(c)) {
      out.push(c);
      seen.add(c);
    }
  }
  for (const c of m.keys()) {
    if (!seen.has(c)) out.push(c);
  }
  return out;
});

function copy(text: string) {
  void navigator.clipboard.writeText(text);
}

function suggestedLine(key: string | undefined) {
  if (!key) return "";
  return `${key}=`;
}
</script>

<template>
  <div v-if="!report" class="muted">Run a check to see results.</div>
  <div v-else class="report">
    <div class="report-summary studio-panel">
      <div class="summary-row">
        <span
          class="stat"
          :class="{ 'stat--bad': report.summary.errors > 0 }"
        >
          {{ report.summary.errors }} errors
        </span>
        <span
          class="stat"
          :class="{ 'stat--warn': report.summary.warnings > 0 }"
        >
          {{ report.summary.warnings }} warnings
        </span>
        <span class="stat">{{ report.summary.infos }} infos</span>
        <span v-if="exitCode != null" class="stat stat--mono">
          exit {{ exitCode }}
        </span>
        <span v-if="failOn" class="stat stat--mono">fail-on {{ failOn }}</span>
      </div>
    </div>

    <div v-if="report.issues.length === 0" class="ok-msg studio-panel">
      No issues found.
    </div>

    <section
      v-for="code in orderedCodes"
      v-else
      :key="code"
      class="issue-group studio-panel"
    >
      <button
        type="button"
        class="issue-group__head"
        @click="toggle(code)"
      >
        <span class="code">{{ code }}</span>
        <span class="count">{{ grouped.get(code)?.length ?? 0 }}</span>
        <span class="chev">{{ expanded.has(code) ? "▼" : "▶" }}</span>
      </button>

      <div v-show="expanded.has(code)" class="issue-group__body">
        <p v-if="fixHints[code]" class="hint">{{ fixHints[code] }}</p>
        <ul class="issue-list">
          <li
            v-for="(issue, idx) in grouped.get(code) ?? []"
            :key="idx"
            class="issue-item"
          >
            <span
              class="studio-badge"
              :class="{
                'studio-badge--error': issue.severity === 'error',
                'studio-badge--warning': issue.severity === 'warning',
                'studio-badge--info': issue.severity === 'info',
              }"
            >
              {{ issue.severity }}
            </span>
            <span v-if="issue.key" class="key">{{ issue.key }}</span>
            <span class="msg">{{ issue.message }}</span>
            <span v-if="issue.file" class="loc">{{ issue.file }}<template v-if="issue.line">:{{ issue.line }}</template></span>
            <div
              v-if="issue.key && (code === 'env.missing_in_env' || code === 'env.missing_in_example')"
              class="actions"
            >
              <button
                type="button"
                class="studio-btn"
                @click="copy(suggestedLine(issue.key))"
              >
                Copy line
              </button>
            </div>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.muted {
  color: var(--muted);
  font-size: 0.9rem;
}
.report {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  align-items: center;
}
.stat {
  font-size: 0.9rem;
  font-weight: 600;
}
.stat--bad {
  color: var(--err);
}
.stat--warn {
  color: var(--warn);
}
.stat--mono {
  font-weight: 500;
  color: var(--muted);
  font-size: 0.8rem;
}
.ok-msg {
  color: var(--ok);
  font-weight: 600;
}
.issue-group__head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  cursor: pointer;
  text-align: left;
  color: var(--text);
}
.code {
  font-family: ui-monospace, monospace;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--accent);
}
.count {
  font-size: 0.75rem;
  color: var(--muted);
}
.chev {
  margin-left: auto;
  color: var(--muted);
  font-size: 0.7rem;
}
.issue-group__body {
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border);
}
.hint {
  margin: 0 0 0.75rem;
  font-size: 0.85rem;
  color: var(--muted);
  line-height: 1.45;
}
.issue-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}
.issue-item {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.65rem;
  align-items: baseline;
  font-size: 0.875rem;
}
.key {
  font-family: ui-monospace, monospace;
  font-size: 0.8rem;
  color: var(--muted);
}
.msg {
  flex: 1 1 100%;
}
.loc {
  flex: 1 1 100%;
  font-family: ui-monospace, monospace;
  font-size: 0.75rem;
  color: var(--muted);
  word-break: break-all;
}
.actions {
  flex: 1 1 100%;
}
</style>
