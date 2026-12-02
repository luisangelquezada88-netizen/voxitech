import { select } from "d3-selection";
import { scaleBand, scaleLinear } from "d3-scale";

import { getLocale, t } from "../i18n";
import type { AppData } from "../lib/types";
import { formatMonth, formatNumber } from "../lib/utils";

let app: AppData | null = null;
let svgElement: SVGSVGElement | null = null;

const WIDTH = 900;
const HEIGHT = 220;
const MARGIN = { top: 18, right: 20, bottom: 38, left: 38 };

export function initTimeline(data: AppData): void {
  app = data;
  svgElement = document.getElementById("timeline") as SVGSVGElement | null;
}

function monthsBetween(start: string, end: string): string[] {
  const result: string[] = [];
  const current = new Date(`${start}-01T00:00:00`);
  const last = new Date(`${end}-01T00:00:00`);
  while (current <= last) {
    result.push(`${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`);
    current.setMonth(current.getMonth() + 1);
  }
  return result;
}

export function renderTimeline(): void {
  if (!app || !svgElement) return;
  const locale = getLocale();
  const months = monthsBetween("2025-01", app.corpus.project.cutoff.slice(0, 7));
  const totals = new Map(months.map((month) => [month, { total: 0, eligible: 0 }]));
  for (const doc of app.corpus.documents) {
    const entry = totals.get(doc.month);
    if (!entry) continue;
    entry.total += 1;
    if (doc.eligible) entry.eligible += 1;
  }
  const max = Math.max(...[...totals.values()].map((entry) => entry.total), 1);
  const x = scaleBand().domain(months).range([MARGIN.left, WIDTH - MARGIN.right]).padding(0.28);
  const y = scaleLinear().domain([0, max]).nice().range([HEIGHT - MARGIN.bottom, MARGIN.top]);

  const svg = select(svgElement);
  svg.selectAll("*").remove();
  svg.attr("viewBox", `0 0 ${WIDTH} ${HEIGHT}`).attr("aria-label", t("time.title"));

  svg
    .append("g")
    .attr("class", "axis")
    .selectAll("line")
    .data(y.ticks(4))
    .join("line")
    .attr("x1", MARGIN.left)
    .attr("x2", WIDTH - MARGIN.right)
    .attr("y1", (tick) => y(tick))
    .attr("y2", (tick) => y(tick));

  svg
    .append("g")
    .attr("class", "axis")
    .selectAll("text")
    .data(y.ticks(4))
    .join("text")
    .attr("x", MARGIN.left - 8)
    .attr("y", (tick) => y(tick))
    .attr("dy", "0.32em")
    .attr("text-anchor", "end")
    .text((tick) => String(tick));

  const bars = svg.append("g");
  for (const month of months) {
    const entry = totals.get(month)!;
    bars
      .append("rect")
      .attr("class", "bar")
      .attr("x", x(month) ?? 0)
      .attr("y", y(entry.total))
      .attr("width", x.bandwidth())
      .attr("height", Math.max(1, y(0) - y(entry.total)))
      .attr("fill-opacity", 0.18)
      .attr("fill", "#191612")
      .append("title")
      .text(`${formatMonth(month, locale)}: ${formatNumber(entry.total, locale)} docs · ${formatNumber(entry.eligible, locale)} ${t("hero.stat.eligible")}`);
    bars
      .append("rect")
      .attr("class", "bar")
      .attr("x", x(month) ?? 0)
      .attr("y", y(entry.eligible))
      .attr("width", x.bandwidth())
      .attr("height", Math.max(1, y(0) - y(entry.eligible)))
      .append("title")
      .text(`${formatMonth(month, locale)}: ${formatNumber(entry.eligible, locale)} ${t("hero.stat.eligible")}`);
  }

  svg
    .append("g")
    .attr("class", "axis")
    .selectAll("text")
    .data(months)
    .join("text")
    .attr("x", (month) => (x(month) ?? 0) + x.bandwidth() / 2)
    .attr("y", HEIGHT - 14)
    .attr("text-anchor", "middle")
    .text((month, index) => (index % 3 === 0 ? formatMonth(month, locale) : ""));
}
