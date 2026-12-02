import { select } from "d3-selection";
import { sankey, sankeyJustify } from "d3-sankey";

import { getLocale, t } from "../i18n";
import { state, updateState } from "../lib/state";
import type { AppData } from "../lib/types";
import { TYPE_COLORS, formatNumber } from "../lib/utils";

interface SNode {
  [key: string]: unknown;
  id: string;
  label: string;
  kind: "type" | "theme";
  value?: number;
  x0?: number;
  x1?: number;
  y0?: number;
  y1?: number;
  index?: number;
}

interface SLink {
  [key: string]: unknown;
  source: string | SNode;
  target: string | SNode;
  value: number;
  index?: number;
  width?: number;
  y0?: number;
  y1?: number;
}

let app: AppData | null = null;
let svgElement: SVGSVGElement | null = null;
let tooltipElement: HTMLElement | null = null;

const WIDTH = 1000;
const HEIGHT = 720;

export function initSankey(data: AppData): void {
  app = data;
  svgElement = document.getElementById("sankey") as SVGSVGElement | null;
  tooltipElement = document.getElementById("sankey-tooltip");
}

function buildGraph(topN: number): { nodes: SNode[]; links: SLink[] } {
  if (!app) return { nodes: [], links: [] };
  const locale = getLocale();
  const allTypes = app.corpus.types.filter((type) =>
    app!.sankey.links.some((link) => link.source === type.id),
  );
  const typeTotals = new Map<string, number>();
  for (const link of app.sankey.links) {
    typeTotals.set(link.source, (typeTotals.get(link.source) ?? 0) + link.value);
  }
  const grandTotal = [...typeTotals.values()].reduce((sum, value) => sum + value, 0);
  const majorTypes = allTypes.filter((type) => (typeTotals.get(type.id) ?? 0) >= grandTotal * 0.01);
  const minorTypeIds = new Set(
    allTypes.filter((type) => !majorTypes.includes(type)).map((type) => type.id),
  );
  const typeNodes: SNode[] = majorTypes.map((type) => ({
    id: type.id,
    label: locale === "es" ? type.label_es : type.label_en,
    kind: "type",
  }));
  if (minorTypeIds.size) {
    typeNodes.push({
      id: "__other_types__",
      label: locale === "es" ? "Otros tipos" : "Other types",
      kind: "type",
    });
  }

  const themeTotals = new Map<string, number>();
  for (const link of app.sankey.links) {
    themeTotals.set(link.target, (themeTotals.get(link.target) ?? 0) + link.value);
  }
  const rankedThemes = app.corpus.themes
    .slice()
    .sort((a, b) => (themeTotals.get(b.id) ?? 0) - (themeTotals.get(a.id) ?? 0));
  const selected = rankedThemes.slice(0, topN);
  const selectedIds = new Set(selected.map((theme) => theme.id));
  const otherThemes = rankedThemes.slice(topN);

  const themeNodes: SNode[] = selected.map((theme) => ({
    id: theme.id,
    label: locale === "es" ? theme.label_es : theme.label_en,
    kind: "theme",
  }));
  if (otherThemes.length) {
    themeNodes.push({
      id: "__other__",
      label: locale === "es" ? "Otros temas" : "Other themes",
      kind: "theme",
    });
  }

  const linkTotals = new Map<string, SLink>();
  for (const link of app.sankey.links) {
    const source = minorTypeIds.has(link.source) ? "__other_types__" : link.source;
    let target: string;
    if (selectedIds.has(link.target)) target = link.target;
    else if (otherThemes.length) target = "__other__";
    else continue;
    const key = `${source}||${target}`;
    const existing = linkTotals.get(key);
    if (existing) existing.value += link.value;
    else linkTotals.set(key, { source, target, value: link.value });
  }
  return { nodes: [...typeNodes, ...themeNodes], links: [...linkTotals.values()] };
}

export function renderSankey(): void {
  if (!app || !svgElement) return;
  const locale = getLocale();
  const topN = Number((document.getElementById("sankey-top") as HTMLSelectElement | null)?.value ?? 13);
  const { nodes, links } = buildGraph(topN);
  const svg = select(svgElement);
  svg.selectAll("*").remove();
  svg.attr("viewBox", `0 0 ${WIDTH} ${HEIGHT}`).attr("aria-label", t("sankey.title"));

  if (!links.length) return;

  const generator = sankey<SNode, SLink>()
    .nodeId((node: SNode) => node.id)
    .nodeWidth(14)
    .nodePadding(18)
    .nodeAlign(sankeyJustify)
    .extent([
      [150, 24],
      [WIDTH - 220, HEIGHT - 24],
    ]);

  const graph = generator({ nodes: nodes.map((node) => ({ ...node })), links: links.map((link) => ({ ...link })) });

  const linkLayer = svg.append("g").attr("fill", "none");
  const nodeLayer = svg.append("g");

  linkLayer
    .selectAll("path")
    .data(graph.links)
    .join("path")
    .attr("class", "link")
    .attr("d", (link: any) => {
      const x0 = link.source.x1;
      const x1 = link.target.x0;
      const y0 = (link.y0 + link.y1) / 2;
      const y1 = (link.y0 + link.y1) / 2;
      const mid = (x0 + x1) / 2;
      return `M${x0},${y0}C${mid},${y0} ${mid},${y1} ${x1},${y1}`;
    })
    .attr("stroke", (link: any) => TYPE_COLORS[link.source.id] ?? "#8a6a1f")
    .attr("stroke-width", (link: any) => Math.max(1, link.width ?? 1))
    .attr("stroke-opacity", 0.38)
    .on("mousemove", (event: MouseEvent, link: any) => {
      if (!tooltipElement) return;
      const rect = svgElement!.getBoundingClientRect();
      tooltipElement.innerHTML = `<strong>${link.source.label} → ${link.target.label}</strong><br />${formatNumber(link.value, locale)} ${t("graph.mentions")}`;
      tooltipElement.style.left = `${event.clientX - rect.left + 12}px`;
      tooltipElement.style.top = `${event.clientY - rect.top + 8}px`;
      tooltipElement.classList.add("visible");
    })
    .on("mouseleave", () => tooltipElement?.classList.remove("visible"));

  const nodeGroups = nodeLayer
    .selectAll("g")
    .data(graph.nodes)
    .join("g")
    .attr("class", "node")
    .attr("transform", (node: any) => `translate(${node.x0},${node.y0})`)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (node: any) => node.label);

  nodeGroups
    .append("rect")
    .attr("x", 0)
    .attr("y", 0)
    .attr("width", (node: any) => node.x1 - node.x0)
    .attr("height", (node: any) => Math.max(2, node.y1 - node.y0))
    .attr("fill", (node: any) => {
      if (node.kind === "theme") return "#191612";
      return TYPE_COLORS[node.id] ?? "#8a6a1f";
    });

  nodeGroups
    .append("text")
    .attr("x", (node: any) => (node.kind === "type" ? -8 : node.x1 - node.x0 + 8))
    .attr("y", (node: any) => {
      const height = node.y1 - node.y0;
      if (node.kind === "type" && height < 18) {
        return (node.index ?? 0) % 2 === 0 ? -8 : height + 18;
      }
      return height / 2;
    })
    .attr("dy", "0.35em")
    .attr("text-anchor", (node: any) => (node.kind === "type" ? "end" : "start"))
    .attr("fill", "#191612")
    .text((node: any) => node.label);

  nodeGroups
    .on("click", (_event, node: any) => {
      if (node.kind === "theme" && node.id !== "__other__") {
        updateState({ theme: state.theme === node.id ? null : node.id });
      }
      if (node.kind === "type") {
        updateState({ type: state.type === node.id ? "all" : node.id });
      }
    })
    .on("mouseenter", (event: MouseEvent, node: any) => {
      if (!tooltipElement) return;
      const rect = svgElement!.getBoundingClientRect();
      tooltipElement.innerHTML = `<strong>${node.label}</strong><br />${formatNumber(node.value ?? 0, locale)} ${t("graph.mentions")}`;
      tooltipElement.style.left = `${event.clientX - rect.left + 12}px`;
      tooltipElement.style.top = `${event.clientY - rect.top + 8}px`;
      tooltipElement.classList.add("visible");
    })
    .on("mouseleave", () => tooltipElement?.classList.remove("visible"));
}

export function sankeyTableHtml(): string {
  if (!app) return "";
  const locale = getLocale();
  const typeLabel = new Map(
    app.corpus.types.map((type) => [type.id, locale === "es" ? type.label_es : type.label_en]),
  );
  const themeLabel = new Map(
    app.corpus.themes.map((theme) => [theme.id, locale === "es" ? theme.label_es : theme.label_en]),
  );
  const rows = app.sankey.links
    .slice()
    .sort((a, b) => b.value - a.value)
    .slice(0, 80)
    .map(
      (link) =>
        `<tr><td>${typeLabel.get(link.source) ?? link.source}</td><td>${themeLabel.get(link.target) ?? link.target}</td><td class="num">${link.value}</td></tr>`,
    )
    .join("");
  return `<table><thead><tr><th>${t("table.type")}</th><th>${t("table.themeCol")}</th><th>${t("table.mentions")}</th></tr></thead><tbody>${rows}</tbody></table>`;
}
