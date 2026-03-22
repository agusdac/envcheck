<script setup lang="ts">
import type { StudioCheckResponse } from "~/composables/useStudioApi";

const raw = ref("");
const parseError = ref<string | null>(null);
const report = ref<StudioCheckResponse["report"] | null>(null);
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

function parseJson() {
  parseError.value = null;
  report.value = null;
  try {
    const r = JSON.parse(raw.value) as unknown;
    if (!r || typeof r !== "object") throw new Error("Expected an object");
    const o = r as Record<string, unknown>;
    if (!Array.isArray(o.issues) || typeof o.summary !== "object") {
      throw new Error("Not an envcheck report (missing issues/summary)");
    }
    report.value = r as StudioCheckResponse["report"];
  } catch (e) {
    parseError.value = String(e);
  }
}

function onFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    raw.value = String(reader.result ?? "");
    parseJson();
  };
  reader.readAsText(f);
  input.value = "";
}
</script>

<template>
  <div class="json-page">
    <h1 class="title">JSON report import</h1>
    <p class="lead">
      Paste output from <code>envcheck --json</code> or load a file. No
      project access — view only.
    </p>

    <section class="studio-panel block">
      <textarea
        v-model="raw"
        class="studio-textarea"
        rows="10"
        placeholder='{ "root": "...", "issues": [...], ... }'
      />
      <div class="row">
        <button type="button" class="studio-btn studio-btn--primary" @click="parseJson">
          Parse JSON
        </button>
        <label class="file">
          <span class="studio-btn">Upload file</span>
          <input type="file" accept="application/json" hidden @change="onFile" />
        </label>
      </div>
      <p v-if="parseError" class="err">{{ parseError }}</p>
    </section>

    <section v-if="meta" class="block">
      <h2 class="h2">Report</h2>
      <ReportPanel
        :report="report"
        :issue-order="meta.issueOrder"
        :fix-hints="meta.fixHints"
        :exit-code="null"
        :fail-on="null"
      />
    </section>
  </div>
</template>

<style scoped>
.json-page {
  max-width: 960px;
}
.title {
  margin: 0 0 0.35rem;
  font-size: 1.35rem;
}
.lead {
  margin: 0 0 1rem;
  color: var(--muted);
  font-size: 0.95rem;
}
.lead code {
  font-size: 0.85em;
}
.block {
  margin-bottom: 1.25rem;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.65rem;
}
.file {
  cursor: pointer;
}
.err {
  color: var(--err);
  font-size: 0.875rem;
  margin-top: 0.5rem;
}
.h2 {
  font-size: 1.05rem;
  margin-bottom: 0.5rem;
}
</style>
