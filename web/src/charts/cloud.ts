import cloud from "d3-cloud";
import { select } from "d3-selection";
import { scaleSqrt } from "d3-scale";

import { getLocale, t } from "../i18n";
import { state } from "../lib/state";
import type { AppData, Term } from "../lib/types";
import { formatNumber, mulberry32 } from "../lib/utils";

const CLOUD_COLORS: Record<string, string> = {
  body_gender: "#a63a26",
  family_childhood: "#1f5b58",
  politics_legitimation: "#8a6a1f",
  other: "#5f574b",
};

let app: AppData | null = null;
let svgElement: SVGSVGElement | null = null;
let currentTerms: Term[] = [];

function termValue(term: Term): number {
  if (state.type !== "all") return term.by_type[state.type] ?? 0;
  return term.frequency;
}

function termTheme(term: Term): string {
  if (state.theme) return state.theme;
  const theme = app?.corpus.themes.find((item) => item.id === term.themes[0]);
  return theme?.family ?? "other";
}

export function initCloud(data: AppData): void {
  app = data;
  svgElement = document.getElementById("cloud") as SVGSVGElement | null;
}

export function cloudTerms(): Term[] {
  if (!app) return [];
  let terms = app.terms.terms.filter((term) => {
    if (state.theme && !term.themes.includes(state.theme)) return false;
    return termValue(term) > 0;
  });
  terms = terms.sort((a, b) => termValue(b) - termValue(a)).slice(0, 30);
  currentTerms = terms;
  return terms;
}

export function renderCloud(): void {
  if (!app || !svgElement) return;
  const terms = cloudTerms();
  const locale = getLocale();
  const view = (document.querySelector("#cloud-view [aria-pressed='true']") as HTMLElement | null)
    ?.dataset.view;
  const svg = select(svgElement);
  svg.selectAll("*").remove();
  if (view === "rank") return;

  svg.attr("viewBox", "0 0 900 470").attr("aria-label", t("cloud.title"));
  if (!terms.length) {
    svg
      .append("text")
      .attr("x", 450)
      .attr("y", 235)
      .attr("text-anchor", "middle")
      .attr("fill", "#5f574b")
      .attr("font-family", "IBM Plex Mono")
      .attr("font-size", 12)
      .text(t("docs.none"));
    return;
  }

  const max = Math.max(...terms.map(termValue), 1);
  const size = scaleSqrt().domain([1, max]).range([14, 54]).clamp(true);
  const words = terms.map((term) => ({
    text: term.display,
    size: size(termValue(term)),
    lemma: term.lemma,
    frequency: termValue(term),
    family: termTheme(term),
  }));

  const layout = cloud()
    .size([900, 470])
    .words(words)
    .padding(3)
    .rotate(() => 0)
    .font("Public Sans")
    .fontSize((word) => word.size)
    .spiral("archimedean")
    .random(mulberry32(42))
    .on("end", (placed) => {
      const groups = svg
        .append("g")
        .attr("transform", "translate(450,235)")
        .selectAll("text")
        .data(placed)
        .join("text")
        .attr("text-anchor", "middle")
        .attr("transform", (word) => `translate(${word.x ?? 0},${word.y ?? 0}) rotate(${word.rotate ?? 0})`)
        .attr("font-size", (word) => word.size)
        .attr("fill", (word: any) => CLOUD_COLORS[String(word.family)] ?? CLOUD_COLORS.other)
        .attr("font-weight", (word: any) => (Number(word.size) > 34 ? "600" : "500"))
        .text((word: any) => String(word.text));

      groups.append("title").text((word: any) => `${word.text}: ${formatNumber(Number(word.frequency), locale)}`);
    });
  layout.start();
  void document.fonts.ready.then(() => {
    // Re-run once the webfont is available so canvas metrics match the SVG text.
    if (svgElement?.isConnected) {
      svg.selectAll("text").remove();
      layout.start();
    }
  });
}

export function renderTermRanking(): void {
  if (!app) return;
  const locale = getLocale();
  const terms = cloudTerms();
  const rank = document.getElementById("term-rank");
  const top = document.getElementById("top-terms");
  if (rank) {
    rank.innerHTML = terms
      .slice(0, 30)
      .map(
        (term) =>
          `<li><span class="rank-lemma">${term.display}</span><span class="rank-count">${formatNumber(termValue(term), locale)}</span><span class="rank-units">${formatNumber(term.units, locale)} u.</span></li>`,
      )
      .join("");
  }
  if (top) {
    top.innerHTML = terms
      .slice(0, 6)
      .map(
        (term) =>
          `<li><span>${term.display}</span><span class="term-count">${formatNumber(termValue(term), locale)}</span></li>`,
      )
      .join("");
  }
}

export function renderCloudFilterStatus(): void {
  const status = document.getElementById("cloud-filter");
  if (!status || !app) return;
  const theme = state.theme ? app.corpus.themes.find((item) => item.id === state.theme) : null;
  const type = state.type !== "all" ? app.corpus.types.find((item) => item.id === state.type) : null;
  const parts: string[] = [];
  if (theme) parts.push(t("cloud.filter.theme", { theme: getLocale() === "es" ? theme.label_es : theme.label_en }));
  if (type) parts.push(t("cloud.filter.type", { type: getLocale() === "es" ? type.label_es : type.label_en }));
  status.textContent = parts.length ? parts.join(" · ") : t("cloud.filter.all");
}
