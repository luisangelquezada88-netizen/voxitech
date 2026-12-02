import "@fontsource-variable/fraunces/wght.css";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/main.css";

import { getLocale, initLocale, setLocale, t } from "./i18n";
import { loadData } from "./lib/data";
import { initStateFromUrl, state, updateState } from "./lib/state";
import type { AppData } from "./lib/types";
import { formatNumber } from "./lib/utils";
import { graphTableHtml, initGraph, renderGraph } from "./charts/graph";
import {
  initCloud,
  renderCloud,
  renderCloudFilterStatus,
  renderTermRanking,
} from "./charts/cloud";
import { initSankey, renderSankey, sankeyTableHtml } from "./charts/sankey";
import { initHeatmap, renderHeatmap } from "./charts/heatmap";
import { initTimeline, renderTimeline } from "./charts/timeline";
import { bindDocuments, initDocuments, renderDocuments } from "./documents";

let app: AppData | null = null;

function setText(id: string, value: string): void {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function renderStats(): void {
  if (!app) return;
  const locale = getLocale();
  const counts = app.manifest.counts;
  setText("stat-docs", formatNumber(counts.documents_total, locale));
  setText("stat-eligible", formatNumber(counts.documents_eligible, locale));
  setText("stat-words", formatNumber(counts.words, locale));
  setText("stat-mentions", formatNumber(counts.mentions_total, locale));
  setText("stat-themes", formatNumber(counts.themes, locale));
  setText("footer-version", t("footer.version", { version: app.manifest.schema_version }));
  setText(
    "colophon",
    `${t("footer.version", { version: app.manifest.schema_version })} · ${app.manifest.generated_at.slice(0, 10)} · ${app.manifest.cutoff}`,
  );
}

function renderMethod(): void {
  if (!app) return;
  const counts = app.manifest.counts;
  setText(
    "method-corpus",
    t("method.corpus.text", {
      docs: formatNumber(counts.documents_total, getLocale()),
      discovered: formatNumber(counts.documents_discovered, getLocale()),
      eligible: formatNumber(counts.documents_eligible, getLocale()),
      words: formatNumber(counts.words, getLocale()),
      units: formatNumber(counts.units, getLocale()),
      cutoff: app.manifest.cutoff,
      source: app.manifest.source,
    }),
  );
}

function renderInspector(): void {
  const inspector = document.getElementById("inspector");
  if (!inspector || !app) return;
  const locale = getLocale();
  if (!state.theme) {
    inspector.innerHTML = `<p class="inspector-empty">${t("graph.inspector.empty")}</p>`;
    return;
  }
  const theme = app.corpus.themes.find((item) => item.id === state.theme);
  if (!theme) {
    inspector.innerHTML = `<p class="inspector-empty">${t("graph.inspector.empty")}</p>`;
    return;
  }
  const terms = app.terms.terms
    .filter((term) => term.themes.includes(theme.id))
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 8);
  const label = locale === "es" ? theme.label_es : theme.label_en;
  const family = locale === "es" ? theme.family_label_es : theme.family_label_en;
  inspector.innerHTML = `
    <p class="inspector-kicker">${family}</p>
    <h3>${label}</h3>
    <p>${t("graph.note")}</p>
    <div class="inspector-stats">
      <div><strong>${formatNumber(theme.units, locale)}</strong><span>${t("graph.units")}</span></div>
      <div><strong>${formatNumber(theme.mentions_total, locale)}</strong><span>${t("graph.mentions")}</span></div>
      <div><strong>${formatNumber(theme.documents, locale)}</strong><span>${t("graph.docs")}</span></div>
      <div><strong>${theme.density.toFixed(1)}</strong><span>/1k</span></div>
    </div>
    <p class="inspector-kicker">${t("graph.terms")}</p>
    <div class="inspector-terms">${terms.map((term) => `<span>${term.display}</span>`).join("")}</div>
    <div class="inspector-actions">
      <button type="button" class="text-button" id="inspector-docs">${t("graph.openDocs")}</button>
      <button type="button" class="text-button" id="inspector-clear">${t("graph.clear")}</button>
    </div>
  `;
  document.getElementById("inspector-docs")?.addEventListener("click", () => {
    window.location.hash = "#documentos";
  });
  document.getElementById("inspector-clear")?.addEventListener("click", () => {
    updateState({ theme: null });
  });
}

function renderChips(): void {
  const container = document.getElementById("type-chips");
  if (!container || !app) return;
  const locale = getLocale();
  const chips = [
    `<button type="button" class="chip" data-type="all" aria-pressed="${state.type === "all"}">${t("graph.all")}</button>`,
    ...app.corpus.types
      .filter((type) => type.documents > 0)
      .map(
        (type) =>
          `<button type="button" class="chip" data-type="${type.id}" aria-pressed="${state.type === type.id}">${locale === "es" ? type.label_es : type.label_en}</button>`,
      ),
  ];
  container.innerHTML = chips.join("");
  container.querySelectorAll<HTMLButtonElement>("[data-type]").forEach((button) => {
    button.addEventListener("click", () => {
      updateState({ type: button.dataset.type ?? "all" });
    });
  });
}

function syncControls(): void {
  const threshold = document.getElementById("threshold") as HTMLInputElement | null;
  if (threshold) threshold.value = String(state.threshold);
  setText("threshold-value", String(state.threshold));
  document.querySelectorAll<HTMLButtonElement>("#graph-metric [data-metric]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.metric === state.metric));
  });
  document.querySelectorAll<HTMLButtonElement>("#type-chips [data-type]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.type === state.type));
  });
}

function fillTables(): void {
  const graphTable = document.getElementById("graph-table");
  if (graphTable) graphTable.innerHTML = graphTableHtml();
  const sankeyTable = document.getElementById("sankey-table");
  if (sankeyTable) sankeyTable.innerHTML = sankeyTableHtml();
}

function refreshAll(): void {
  if (!app) return;
  renderChips();
  syncControls();
  renderGraph();
  renderCloud();
  renderTermRanking();
  renderCloudFilterStatus();
  renderSankey();
  renderHeatmap();
  renderTimeline();
  renderDocuments(true);
  renderInspector();
  renderStats();
  renderMethod();
  fillTables();
}

function bindControls(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => {
      const locale = button.dataset.lang === "en" ? "en" : "es";
      window.localStorage.setItem("voxitech-lang", locale);
      const url = new URL(window.location.href);
      if (locale === "en") url.searchParams.set("lang", "en");
      else url.searchParams.delete("lang");
      window.history.replaceState(null, "", url.toString());
      setLocale(locale);
      refreshAll();
    });
  });

  const search = document.getElementById("graph-search") as HTMLInputElement | null;
  search?.addEventListener("input", () => renderGraph());

  const threshold = document.getElementById("threshold") as HTMLInputElement | null;
  threshold?.addEventListener("input", () => {
    const value = Number(threshold.value);
    updateState({ threshold: value });
  });

  document.querySelectorAll<HTMLButtonElement>("#graph-metric [data-metric]").forEach((button) => {
    button.addEventListener("click", () => {
      updateState({ metric: button.dataset.metric === "npmi" ? "npmi" : "weight" });
    });
  });

  document.getElementById("graph-reset")?.addEventListener("click", () => {
    const searchInput = document.getElementById("graph-search") as HTMLInputElement | null;
    if (searchInput) searchInput.value = "";
    updateState({
      theme: null,
      type: "all",
      threshold: app?.graph.meta.recommended_threshold ?? 3,
      metric: "weight",
    });
  });

  document.querySelectorAll<HTMLButtonElement>("#cloud-view [data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll<HTMLButtonElement>("#cloud-view [data-view]").forEach((item) => {
        item.setAttribute("aria-pressed", String(item === button));
      });
      const rank = button.dataset.view === "rank";
      const cloudSvg = document.getElementById("cloud") as SVGSVGElement | null;
      const termRank = document.getElementById("term-rank");
      if (cloudSvg) cloudSvg.style.display = rank ? "none" : "";
      if (termRank) termRank.hidden = !rank;
      if (rank) renderTermRanking();
      else renderCloud();
    });
  });

  const sankeyTop = document.getElementById("sankey-top") as HTMLSelectElement | null;
  sankeyTop?.addEventListener("change", () => renderSankey());

  document.getElementById("sankey-table-toggle")?.addEventListener("click", () => {
    const table = document.getElementById("sankey-table");
    if (!table) return;
    table.hidden = !table.hidden;
  });

  document.addEventListener("statechange", () => {
    refreshAll();
  });
  document.addEventListener("localechange", () => {
    refreshAll();
  });
}

async function main(): Promise<void> {
  initLocale();
  initStateFromUrl();
  try {
    app = await loadData();
  } catch (error) {
    const main = document.getElementById("contenido");
    if (main) {
      const banner = document.createElement("p");
      banner.className = "noscript";
      banner.textContent =
        "No se pudieron cargar los datos del tablero. Revisa la consola o descarga el manifiesto en data/manifest.json.";
      main.prepend(banner);
    }
    console.error(error);
    return;
  }

  initGraph(app);
  initCloud(app);
  initSankey(app);
  initHeatmap(app);
  initTimeline(app);
  initDocuments(app);
  bindDocuments();
  bindControls();
  if (window.matchMedia("(max-width: 760px)").matches) {
    document.querySelector<HTMLButtonElement>('#cloud-view [data-view="rank"]')?.click();
  }
  if (!new URLSearchParams(window.location.search).has("t")) {
    state.threshold = app.graph.meta.recommended_threshold;
  }
  const thresholdInput = document.getElementById("threshold") as HTMLInputElement | null;
  if (thresholdInput) {
    thresholdInput.max = String(app.graph.meta.max_weight);
    thresholdInput.value = String(state.threshold);
  }
  document.querySelectorAll<HTMLAnchorElement>("[data-download]").forEach((link) => {
    const file = link.dataset.download;
    if (!file) return;
    link.href = `${import.meta.env.BASE_URL}data/${file}`;
    link.download = file;
  });
  refreshAll();
}

void main();
