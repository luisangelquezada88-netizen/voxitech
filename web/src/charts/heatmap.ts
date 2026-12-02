import { getLocale, t } from "../i18n";
import type { AppData } from "../lib/types";
import { formatNumber } from "../lib/utils";

let app: AppData | null = null;

export function initHeatmap(data: AppData): void {
  app = data;
}

export function renderHeatmap(): void {
  const container = document.getElementById("heatmap");
  if (!container || !app) return;
  const locale = getLocale();
  const themeOrder = app.corpus.themes.slice().sort((a, b) => b.mentions_total - a.mentions_total);
  const types = app.corpus.types.filter(
    (type) => type.words > 0 && app!.sankey.links.some((link) => link.source === type.id),
  );
  const valueByKey = new Map(
    app.sankey.links.map((link) => [`${link.source}|${link.target}`, link.value]),
  );
  const density = (typeId: string, themeId: string) => {
    const type = app!.corpus.types.find((item) => item.id === typeId);
    const value = valueByKey.get(`${typeId}|${themeId}`) ?? 0;
    return type && type.words ? (value / type.words) * 1000 : 0;
  };
  const max = Math.max(
    ...types.flatMap((type) => themeOrder.map((theme) => density(type.id, theme.id))),
    0.0001,
  );

  container.innerHTML = "";
  container.setAttribute("aria-label", t("heatmap.title"));
  container.style.gridTemplateColumns = `160px repeat(${themeOrder.length}, minmax(42px, 1fr))`;

  const corner = document.createElement("div");
  corner.className = "hm-label";
  corner.textContent = locale === "es" ? "Tipo / tema" : "Type / theme";
  container.append(corner);

  for (const theme of themeOrder) {
    const label = document.createElement("div");
    label.className = "hm-label hm-col";
    label.textContent = locale === "es" ? theme.label_es : theme.label_en;
    container.append(label);
  }

  for (const type of types) {
    const rowLabel = document.createElement("div");
    rowLabel.className = "hm-label";
    rowLabel.textContent = locale === "es" ? type.label_es : type.label_en;
    container.append(rowLabel);
    for (const theme of themeOrder) {
      const value = density(type.id, theme.id);
      const ratio = value / max;
      const cell = document.createElement("div");
      cell.className = "hm-cell";
      cell.style.background = `color-mix(in srgb, #a63a26 ${Math.round(ratio * 82 + 4)}%, #ece5d6)`;
      cell.style.color = ratio > 0.58 ? "#fbf7ee" : "#191612";
      cell.textContent = value >= 0.05 ? value.toFixed(1) : "";
      cell.title = `${locale === "es" ? type.label_es : type.label_en} · ${locale === "es" ? theme.label_es : theme.label_en}: ${formatNumber(value, locale)} ${locale === "es" ? "por 1.000 palabras" : "per 1,000 words"}`;
      cell.setAttribute("aria-label", cell.title);
      container.append(cell);
    }
  }
}
