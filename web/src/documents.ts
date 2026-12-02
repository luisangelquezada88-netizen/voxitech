import { getLocale, t } from "./i18n";
import { state } from "./lib/state";
import type { AppData, DocumentRecord } from "./lib/types";
import { formatDate, formatNumber } from "./lib/utils";

let app: AppData | null = null;
let docThemes = new Map<string, Set<string>>();
let visible = 40;
const PAGE = 40;

export function initDocuments(data: AppData): void {
  app = data;
  docThemes = new Map();
  for (const unit of data.units.units) {
    const set = docThemes.get(unit.doc) ?? new Set<string>();
    for (const theme of unit.t) set.add(theme);
    docThemes.set(unit.doc, set);
  }
}

function matches(doc: DocumentRecord, query: string): boolean {
  if (state.type !== "all" && doc.type_group !== state.type) return false;
  if (state.theme) {
    const themes = docThemes.get(doc.id);
    if (!themes || !themes.has(state.theme)) return false;
  }
  if (!query) return true;
  const haystack = `${doc.title} ${doc.speaker} ${doc.type_group}`.toLowerCase();
  return haystack.includes(query);
}

export function renderDocuments(reset = false): void {
  if (!app) return;
  if (reset) visible = PAGE;
  const list = document.getElementById("doc-list");
  const count = document.getElementById("doc-count");
  const more = document.getElementById("doc-more") as HTMLButtonElement | null;
  if (!list) return;
  const locale = getLocale();
  const query = ((document.getElementById("doc-search") as HTMLInputElement | null)?.value ?? "")
    .trim()
    .toLowerCase();
  const filtered = app.corpus.documents
    .filter((doc) => matches(doc, query))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  if (count) count.textContent = t("docs.count", { n: Math.min(visible, filtered.length), total: filtered.length });
  list.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "note";
    empty.textContent = t("docs.none");
    list.append(empty);
    if (more) more.hidden = true;
    return;
  }

  const typeLabels = new Map(
    app.corpus.types.map((type) => [type.id, locale === "es" ? type.label_es : type.label_en]),
  );

  for (const doc of filtered.slice(0, visible)) {
    const row = document.createElement("article");
    row.className = "doc-row";

    const date = document.createElement("span");
    date.className = "doc-date";
    date.textContent = formatDate(doc.date, locale);

    const title = document.createElement("div");
    title.className = "doc-title";
    const link = document.createElement("a");
    link.href = doc.url;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = doc.title || "(sin título)";
    title.append(link);

    const type = document.createElement("span");
    type.className = "doc-type";
    type.textContent = typeLabels.get(doc.type_group) ?? doc.type_group;

    const words = document.createElement("span");
    words.className = "doc-words";
    words.textContent = `${formatNumber(doc.words, locale)} w.`;

    row.append(date, title, type, words);
    list.append(row);
  }

  if (more) more.hidden = visible >= filtered.length;
}

export function bindDocuments(): void {
  const search = document.getElementById("doc-search") as HTMLInputElement | null;
  search?.addEventListener("input", () => renderDocuments(true));
  const more = document.getElementById("doc-more") as HTMLButtonElement | null;
  more?.addEventListener("click", () => {
    visible += PAGE;
    renderDocuments(false);
  });
}
