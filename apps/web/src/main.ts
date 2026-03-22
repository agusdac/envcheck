import "./style.css";

type Report = {
  root: string;
  issues: Array<{
    code: string;
    severity: string;
    message: string;
    key?: string;
    file?: string;
    line?: number;
  }>;
  summary: { errors: number; warnings: number; infos: number };
  referencedKeys: string[];
  exampleKeys: string[];
};

const STORAGE_REPORT = "envcheck:last-report";
const LEGACY_STORAGE_REPORT = "env-check:last-report";
const STORAGE_HISTORY = "envcheck:history";
const LEGACY_STORAGE_HISTORY = "env-check:history";

function migrateLegacyWebStorage() {
  try {
    if (!localStorage.getItem(STORAGE_REPORT)) {
      const leg = localStorage.getItem(LEGACY_STORAGE_REPORT);
      if (leg) {
        localStorage.setItem(STORAGE_REPORT, leg);
        localStorage.removeItem(LEGACY_STORAGE_REPORT);
      }
    }
    if (!localStorage.getItem(STORAGE_HISTORY)) {
      const leg = localStorage.getItem(LEGACY_STORAGE_HISTORY);
      if (leg) {
        localStorage.setItem(STORAGE_HISTORY, leg);
        localStorage.removeItem(LEGACY_STORAGE_HISTORY);
      }
    }
  } catch {
    /* ignore */
  }
}

function loadReport(): Report | null {
  try {
    const raw = localStorage.getItem(STORAGE_REPORT);
    if (!raw) return null;
    return JSON.parse(raw) as Report;
  } catch {
    return null;
  }
}

function saveReport(r: Report) {
  localStorage.setItem(STORAGE_REPORT, JSON.stringify(r));
}

function pushHistorySnapshot(label: string, r: Report) {
  const raw = localStorage.getItem(STORAGE_HISTORY);
  const arr = raw ? (JSON.parse(raw) as unknown[]) : [];
  arr.push({
    at: new Date().toISOString(),
    label,
    summary: r.summary,
    keys: {
      referenced: r.referencedKeys.length,
      example: r.exampleKeys.length,
    },
  });
  localStorage.setItem(STORAGE_HISTORY, JSON.stringify(arr.slice(-50)));
}

function renderReport(r: Report): string {
  const rows = r.issues
    .map(
      (i) =>
        `<tr><td>${escapeHtml(i.severity)}</td><td><code>${escapeHtml(i.code)}</code></td><td>${escapeHtml(i.key ?? "")}</td><td>${escapeHtml(i.message)}</td><td>${escapeHtml(i.file ? `${i.file}:${i.line ?? ""}` : "")}</td></tr>`,
    )
    .join("");
  return `
    <section class="panel">
      <h2>Summary</h2>
      <p>Root: <code>${escapeHtml(r.root)}</code></p>
      <ul class="stats">
        <li><span class="err">${r.summary.errors}</span> errors</li>
        <li><span class="warn">${r.summary.warnings}</span> warnings</li>
        <li><span class="info">${r.summary.infos}</span> infos</li>
      </ul>
    </section>
    <section class="panel">
      <h2>Issues</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Severity</th><th>Code</th><th>Key</th><th>Message</th><th>Location</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="5">No issues</td></tr>`}</tbody>
        </table>
      </div>
    </section>
    <section class="panel">
      <h2>Keys</h2>
      <p><strong>Referenced (${r.referencedKeys.length}):</strong> <code class="wrap">${escapeHtml(r.referencedKeys.join(", "))}</code></p>
      <p><strong>Example (${r.exampleKeys.length}):</strong> <code class="wrap">${escapeHtml(r.exampleKeys.join(", "))}</code></p>
    </section>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderHistory(): string {
  const raw = localStorage.getItem(STORAGE_HISTORY);
  if (!raw) return "<p>No snapshots yet.</p>";
  const arr = JSON.parse(raw) as Array<{
    at: string;
    label: string;
    summary: Report["summary"];
    keys: { referenced: number; example: number };
  }>;
  return `<ul class="history">${arr
    .slice()
    .reverse()
    .map(
      (h) =>
        `<li><time>${escapeHtml(h.at)}</time> — <strong>${escapeHtml(h.label)}</strong> — errors ${h.summary.errors}, warnings ${h.summary.warnings} — keys ref ${h.keys.referenced} / ex ${h.keys.example}</li>`,
    )
    .join("")}</ul>`;
}

const app = document.querySelector<HTMLDivElement>("#app")!;

app.innerHTML = `
  <header>
    <h1>envcheck viewer</h1>
    <p>Paste JSON from <code>envcheck --json</code> or load a file. History is stored locally in your browser.</p>
  </header>
  <main>
    <section class="panel controls">
      <textarea id="json-input" placeholder='Paste report JSON here…' rows="6"></textarea>
      <div class="row">
        <button type="button" id="parse">Parse JSON</button>
        <label class="file-btn">Upload file<input type="file" id="file" accept="application/json" hidden /></label>
        <input type="text" id="snap-label" placeholder="Snapshot label" />
        <button type="button" id="snapshot">Save snapshot</button>
        <button type="button" id="clear-history">Clear history</button>
      </div>
    </section>
    <div id="out"></div>
    <section class="panel">
      <h2>History</h2>
      <div id="hist"></div>
    </section>
  </main>
`;

const out = document.querySelector<HTMLDivElement>("#out")!;
const hist = document.querySelector<HTMLDivElement>("#hist")!;

function refresh() {
  const r = loadReport();
  out.innerHTML = r ? renderReport(r) : "<p class=\"muted\">No report loaded.</p>";
  hist.innerHTML = renderHistory();
}

document.getElementById("parse")!.addEventListener("click", () => {
  const raw = (document.getElementById("json-input") as HTMLTextAreaElement)
    .value;
  try {
    const r = JSON.parse(raw) as Report;
    saveReport(r);
    refresh();
  } catch {
    alert("Invalid JSON");
  }
});

document.getElementById("file")!.addEventListener("change", (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  f.text().then((t) => {
    try {
      const r = JSON.parse(t) as Report;
      saveReport(r);
      (document.getElementById("json-input") as HTMLTextAreaElement).value = t;
      refresh();
    } catch {
      alert("Invalid JSON file");
    }
  });
});

document.getElementById("snapshot")!.addEventListener("click", () => {
  const r = loadReport();
  if (!r) {
    alert("Load a report first");
    return;
  }
  const label =
    (document.getElementById("snap-label") as HTMLInputElement).value ||
    "snapshot";
  pushHistorySnapshot(label, r);
  refresh();
});

document.getElementById("clear-history")!.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_HISTORY);
  localStorage.removeItem(LEGACY_STORAGE_HISTORY);
  refresh();
});

migrateLegacyWebStorage();
refresh();
