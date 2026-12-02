import { select } from "d3-selection";
import { scaleSqrt } from "d3-scale";

import { getLocale, t } from "../i18n";
import { state, updateState } from "../lib/state";
import type { AppData, GraphEdge, GraphNode } from "../lib/types";
import { FAMILY_COLORS, formatNumber } from "../lib/utils";

interface NodeDatum extends GraphNode {
  r: number;
  x: number;
  y: number;
}

let app: AppData | null = null;
let nodeData: NodeDatum[] = [];
let positions = new Map<string, { x: number; y: number }>();
let svgElement: SVGSVGElement | null = null;
let tooltipElement: HTMLElement | null = null;

const SHORT_LABELS: Record<string, { es: string; en: string }> = {
  genero_y_sexo: { es: "Género y sexo", en: "Gender & sex" },
  mujer_hombre_ninas_ninos: { es: "Mujeres y hombres", en: "Women & men" },
  familia_y_parentalidad: { es: "Familia", en: "Family" },
  infancia_y_proteccion: { es: "Infancia", en: "Childhood" },
  sexualidad_y_orientacion: { es: "Sexualidad", en: "Sexuality" },
  identidad_de_genero: { es: "Identidad", en: "Identity" },
  personas_trans: { es: "Personas trans", en: "Trans people" },
  cuerpo_y_reproduccion: { es: "Cuerpo", en: "Body" },
  feminismo_e_igualdad: { es: "Feminismo", en: "Feminism" },
  religion_fe_moralidad: { es: "Religión", en: "Religion" },
  nacion_orden_seguridad: { es: "Nación/orden", en: "Nation/order" },
  adversarios_politicos: { es: "Adversarios", en: "Opponents" },
  legitimacion: { es: "Legitimación", en: "Legitimation" },
};

function shortLabel(node: GraphNode, locale: string): string {
  return SHORT_LABELS[node.id]?.[locale === "es" ? "es" : "en"] ?? (locale === "es" ? node.label_es : node.label_en);
}

const WIDTH = 900;
const HEIGHT = 640;

function seededPositions(nodes: GraphNode[]): Map<string, { x: number; y: number }> {
  const result = new Map<string, { x: number; y: number }>();
  const columns: Record<string, { x: number; ys: number[] }> = {
    body_gender: { x: 245, ys: [82, 176, 270, 364, 458, 552] },
    family_childhood: { x: 515, ys: [210, 360] },
    politics_legitimation: { x: 735, ys: [92, 198, 304, 410, 516] },
  };
  const groups = new Map<string, GraphNode[]>();
  for (const node of nodes) {
    const list = groups.get(node.family) ?? [];
    list.push(node);
    groups.set(node.family, list);
  }
  for (const [family, members] of groups) {
    const column = columns[family] ?? { x: 450, ys: [120, 240, 360, 480] };
    members.forEach((node, index) => {
      result.set(node.id, { x: column.x, y: column.ys[index] ?? 120 + index * 90 });
    });
  }
  return result;
}

function unitEdges(): GraphEdge[] {
  if (!app) return [];
  const docGroup = new Map(app.corpus.documents.map((doc) => [doc.id, doc.type_group]));
  const counts = new Map<string, number>();
  const totals = new Map<string, number>();
  const units = app.units.units.filter(
    (unit) => state.type === "all" || docGroup.get(unit.doc) === state.type,
  );
  for (const unit of units) {
    for (const theme of unit.t) totals.set(theme, (totals.get(theme) ?? 0) + 1);
    const sorted = [...unit.t].sort();
    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        const key = `${sorted[i]}||${sorted[j]}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  const n = units.length || 1;
  return [...counts.entries()].map(([key, weight]) => {
    const [source, target] = key.split("||");
    const pAb = weight / n;
    const pA = (totals.get(source) ?? 0) / n;
    const pB = (totals.get(target) ?? 0) / n;
    let npmi = 0;
    if (pAb > 0 && pA > 0 && pB > 0) {
      npmi = pAb < 1 ? Math.log(pAb / (pA * pB)) / -Math.log(pAb) : 1;
    }
    return { source, target, weight, npmi: Math.max(-1, Math.min(1, npmi)) };
  });
}

function nodeUnits(): Map<string, number> {
  if (!app) return new Map();
  const docGroup = new Map(app.corpus.documents.map((doc) => [doc.id, doc.type_group]));
  const counts = new Map<string, number>();
  for (const unit of app.units.units) {
    if (state.type !== "all" && docGroup.get(unit.doc) !== state.type) continue;
    for (const theme of unit.t) counts.set(theme, (counts.get(theme) ?? 0) + 1);
  }
  return counts;
}

export function initGraph(data: AppData): void {
  app = data;
  svgElement = document.getElementById("graph") as SVGSVGElement | null;
  tooltipElement = document.getElementById("graph-tooltip");
}

export function renderGraph(): void {
  if (!app || !svgElement) return;
  const locale = getLocale();
  const search = (document.getElementById("graph-search") as HTMLInputElement | null)?.value
    .trim()
    .toLowerCase();
  const edges = unitEdges().filter((edge) => edge.weight >= state.threshold);
  const units = nodeUnits();
  const maxUnits = Math.max(...app.graph.nodes.map((node) => units.get(node.id) ?? 0), 1);
  const maxWeight = Math.max(...edges.map((edge) => edge.weight), 1);
  const radius = scaleSqrt().domain([0, maxUnits]).range([8, 30]).clamp(true);
  const width = scaleSqrt().domain([1, maxWeight]).range([0.6, 6]).clamp(true);
  const opacity = state.metric === "npmi" ? (value: number) => 0.15 + Math.max(0, value) * 0.65 : () => 0.3;

  if (positions.size === 0) {
    positions = seededPositions(app.graph.nodes);
    nodeData = app.graph.nodes.map((node) => ({
      ...node,
      x: positions.get(node.id)?.x ?? WIDTH / 2,
      y: positions.get(node.id)?.y ?? HEIGHT / 2,
      r: radius(units.get(node.id) ?? 0),
    }));
  }

  const selected = state.theme;
  const neighbors = new Set<string>();
  if (selected) {
    neighbors.add(selected);
    for (const edge of edges) {
      if (edge.source === selected) neighbors.add(edge.target);
      if (edge.target === selected) neighbors.add(edge.source);
    }
  }

  const svg = select(svgElement);
  svg.selectAll("*").remove();
  svg.attr("viewBox", `0 0 ${WIDTH} ${HEIGHT}`).attr("aria-label", t("graph.title"));

  const familyById = new Map(app.corpus.families.map((family) => [family.id, family]));
  const guideLayer = svg.append("g").attr("aria-hidden", "true");
  for (const [familyId, x] of [
    ["body_gender", 245],
    ["family_childhood", 515],
    ["politics_legitimation", 735],
  ] as const) {
    const family = familyById.get(familyId);
    guideLayer
      .append("line")
      .attr("x1", x)
      .attr("x2", x)
      .attr("y1", 38)
      .attr("y2", HEIGHT - 24)
      .attr("stroke", "#3a342b")
      .attr("stroke-dasharray", "2 7");
    guideLayer
      .append("text")
      .attr("x", x)
      .attr("y", 24)
      .attr("text-anchor", "middle")
      .attr("fill", FAMILY_COLORS[familyId] ?? FAMILY_COLORS.other)
      .attr("font-family", "IBM Plex Mono")
      .attr("font-size", 9)
      .attr("letter-spacing", "0.08em")
      .text(family ? (locale === "es" ? family.label_es : family.label_en) : familyId);
  }

  const edgeLayer = svg.append("g").attr("aria-hidden", "true");
  const nodeLayer = svg.append("g");

  if (edges.length === 0) {
    svg
      .append("text")
      .attr("x", WIDTH / 2)
      .attr("y", HEIGHT / 2)
      .attr("text-anchor", "middle")
      .attr("fill", "#b9ae9a")
      .attr("font-family", "IBM Plex Mono")
      .attr("font-size", 11)
      .text(t("graph.empty"));
  }

  const nodeById = new Map(nodeData.map((node) => [node.id, node]));

  edgeLayer
    .selectAll("line")
    .data(edges)
    .join("line")
    .attr("class", "edge")
    .attr("x1", (edge) => nodeById.get(edge.source)?.x ?? 0)
    .attr("y1", (edge) => nodeById.get(edge.source)?.y ?? 0)
    .attr("x2", (edge) => nodeById.get(edge.target)?.x ?? 0)
    .attr("y2", (edge) => nodeById.get(edge.target)?.y ?? 0)
    .attr("stroke-width", (edge) =>
      state.metric === "npmi" ? 0.7 + Math.max(0, edge.npmi) * 5 : width(edge.weight),
    )
    .attr("stroke-opacity", (edge) =>
      state.metric === "npmi" ? opacity(edge.npmi) : 0.28,
    )
    .attr("class", (edge) => {
      const dim = selected && !(edge.source === selected || edge.target === selected);
      return `edge${dim ? " dimmed" : ""}`;
    });

  const groups = nodeLayer
    .selectAll<SVGGElement, NodeDatum>("g")
    .data(nodeData, (node) => node.id)
    .join("g")
    .attr("class", (node) => {
      const matches = !search || node.label_es.toLowerCase().includes(search) || node.label_en.toLowerCase().includes(search);
      const dim = (selected && !neighbors.has(node.id)) || !matches;
      return `node${dim ? " dimmed" : ""}${node.id === selected ? " selected" : ""}`;
    })
    .attr("transform", (node) => `translate(${node.x},${node.y})`)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (node) =>
      `${locale === "es" ? node.label_es : node.label_en}: ${formatNumber(units.get(node.id) ?? 0, locale)} ${t("graph.units")}`,
    );

  groups
    .append("circle")
    .attr("r", (node) => radius(units.get(node.id) ?? 0))
    .attr("fill", (node) => FAMILY_COLORS[node.family] ?? FAMILY_COLORS.other)
    .attr("fill-opacity", 0.92);

  groups
    .append("text")
    .attr("x", (node) => {
      const r = radius(units.get(node.id) ?? 0);
      return node.x < WIDTH * 0.4 ? -r - 7 : r + 7;
    })
    .attr("y", 3)
    .attr("text-anchor", (node) => (node.x < WIDTH * 0.4 ? "end" : "start"))
    .text((node) => shortLabel(node, locale));

  const showTooltip = (event: MouseEvent, node: NodeDatum) => {
    if (!tooltipElement) return;
    const rect = svgElement!.getBoundingClientRect();
    tooltipElement.innerHTML = `<strong>${locale === "es" ? node.label_es : node.label_en}</strong><br />${formatNumber(units.get(node.id) ?? 0, locale)} ${t("graph.units")} · ${formatNumber(node.mentions, locale)} ${t("graph.mentions")}`;
    tooltipElement.style.left = `${event.clientX - rect.left + 14}px`;
    tooltipElement.style.top = `${event.clientY - rect.top + 10}px`;
    tooltipElement.classList.add("visible");
  };

  groups
    .on("mouseenter", (event: MouseEvent, node) => {
      showTooltip(event, node);
      select(event.currentTarget as SVGGElement).raise();
    })
    .on("mousemove", (event: MouseEvent, node) => showTooltip(event, node))
    .on("mouseleave", () => tooltipElement?.classList.remove("visible"))
    .on("click", (_event, node) => {
      updateState({ theme: state.theme === node.id ? null : node.id });
    })
    .on("keydown", (event: KeyboardEvent, node) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        updateState({ theme: state.theme === node.id ? null : node.id });
      }
    });
}

export function graphTableHtml(): string {
  if (!app) return "";
  const locale = getLocale();
  const units = nodeUnits();
  const familyById = new Map(app.corpus.families.map((family) => [family.id, family]));
  const rows = app.graph.nodes
    .slice()
    .sort((a, b) => (units.get(b.id) ?? 0) - (units.get(a.id) ?? 0))
    .map((node) => {
      const family = familyById.get(node.family);
      const familyLabel = family
        ? locale === "es"
          ? family.label_es
          : family.label_en
        : node.family;
      const label = locale === "es" ? node.label_es : node.label_en;
      return `<tr><td>${label}</td><td>${familyLabel}</td><td class="num">${units.get(node.id) ?? 0}</td><td class="num">${node.mentions}</td></tr>`;
    })
    .join("");
  return `<table><thead><tr><th>${t("table.theme")}</th><th>${t("table.family")}</th><th>${t("table.units")}</th><th>${t("table.mentions")}</th></tr></thead><tbody>${rows}</tbody></table>`;
}
