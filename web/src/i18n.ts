export type Locale = "es" | "en";

const messages: Record<Locale, Record<string, string>> = {
  es: {
    skip: "Saltar al contenido",
    "nav.map": "Mapa",
    "nav.vocab": "Vocabulario",
    "nav.flows": "Flujos",
    "nav.types": "Tipos",
    "nav.time": "Tiempo",
    "nav.docs": "Documentos",
    "nav.method": "Método",
    "hero.expedient": "Expediente 01",
    "hero.corpus": "Corpus v2",
    "hero.date": "Corte 30 nov 2026",
    "hero.title": "Género, familia y cuerpo en la comunicación oficial",
    "hero.deck":
      "Un mapa trazable de cómo se nombran el sexo, la familia y el cuerpo en los documentos publicados por la Casa Blanca. Frecuencia léxica, no intención.",
    "hero.stat.docs": "documentos",
    "hero.stat.eligible": "analizables",
    "hero.stat.words": "palabras",
    "hero.stat.mentions": "menciones léxicas",
    "hero.stat.themes": "temas",
    "hero.scope.tag": "Alcance",
    "hero.scope.text":
      "Corpus censal de documentos textuales oficiales. Incluye órdenes firmadas, fichas, comunicados, declaraciones y las pocas transcripciones disponibles. Los videos sin transcripción no se analizan.",
    "graph.title": "Mapa de temas",
    "graph.deck":
      "Dos temas se conectan cuando aparecen en la misma unidad de análisis. El tamaño del nodo indica en cuántas unidades aparece; el grosor, cuántas comparten.",
    "graph.search": "Buscar tema",
    "graph.type": "Tipo de documento",
    "graph.threshold": "Umbral de co-ocurrencia",
    "graph.metric": "Métrica",
    "graph.metric.weight": "Conteo",
    "graph.metric.npmi": "NPMI",
    "graph.reset": "Reiniciar",
    "graph.note":
      "Una arista indica co-presencia en la misma unidad; no implica relación causal, dirección ni intención. Las posiciones son fijas para comparar filtros.",
    "graph.inspector.empty":
      "Selecciona un tema para ver su familia, sus términos y sus documentos.",
    "graph.table": "Ver tabla de nodos y aristas",
    "table.theme": "Tema",
    "table.family": "Familia",
    "table.units": "Unidades",
    "table.mentions": "Menciones",
    "table.type": "Tipo",
    "table.themeCol": "Tema",
    "graph.all": "Todos",
    "graph.family": "Familia",
    "graph.units": "unidades",
    "graph.mentions": "menciones",
    "graph.docs": "documentos",
    "graph.terms": "Términos asociados",
    "graph.openDocs": "Ver documentos del tema",
    "graph.clear": "Quitar selección",
    "graph.empty": "No hay co-ocurrencias por encima de este umbral para el filtro actual.",
    "cloud.title": "Vocabulario",
    "cloud.deck":
      "Tamaño proporcional a la frecuencia de los términos del diccionario, no a su importancia analítica. El ranking es la lectura precisa; la nube, la lectura rápida.",
    "cloud.view.cloud": "Nube",
    "cloud.view.rank": "Ranking",
    "cloud.note":
      "Se excluyen fórmulas de plantilla y se agrupan variantes superficiales (woman/women). El conteo exacto está en el ranking y en la tabla descargable.",
    "cloud.top": "Términos principales",
    "cloud.filter.all": "Todos los temas",
    "cloud.filter.theme": "Tema: {theme}",
    "cloud.filter.type": "Tipo: {type}",
    "sankey.title": "Flujos de mención",
    "sankey.deck":
      "Volumen de menciones desde el tipo de documento hacia cada tema. La dirección es jerárquica y descriptiva: no es una secuencia temporal ni una relación causal.",
    "sankey.topn": "Temas visibles",
    "sankey.all": "Todos",
    "sankey.table": "Ver tabla",
    "sankey.note":
      "El ancho representa la suma de frecuencias de los términos del tema en ese tipo de documento. Los tipos con menos del 1% de las menciones se agrupan en «Otros tipos»; la tabla muestra el detalle. Un tema puede recibir menciones de varios tipos; los totales no son personas ni documentos únicos.",
    "heatmap.title": "Tipo de documento × tema",
    "heatmap.deck":
      "Densidad de menciones por 1.000 palabras. Permite comparar documentos de distinta extensión sin confundir volumen con énfasis.",
    "heatmap.note":
      "Las celdas vacías indican cero menciones registradas, no ausencia de discurso. Los temas no son mutuamente excluyentes.",
    "time.title": "Tiempo",
    "time.deck":
      "Documentos analizables por mes. No se dibuja una línea de tendencia: la publicación oficial es irregular y no mide la opinión pública.",
    "time.legend.total": "Documentos totales",
    "time.legend.eligible": "Analizables",
    "docs.title": "Documentos",
    "docs.deck":
      "Índice de trazabilidad. Cada fila enlaza a la fuente original. No se reproduce el texto completo en este sitio.",
    "docs.search": "Buscar por título u orador",
    "docs.more": "Cargar más",
    "docs.count": "{n} de {total} documentos",
    "docs.none": "No hay documentos que coincidan con este filtro.",
    "method.title": "Método y límites",
    "method.deck":
      "Todo número de esta página es reproducible desde los archivos de datos y el manifiesto de versión. Lo que sigue es la letra pequeña, escrita en grande.",
    "method.corpus.title": "Corpus",
    "method.seg.title": "Unidad de análisis",
    "method.seg.text":
      "Unidades de 120–220 palabras construidas por oraciones completas; nunca se corta una oración salvo que supere el máximo. Cada unidad conserva documento, fecha, tipo y orador.",
    "method.dict.title": "Diccionario y vista depurada",
    "method.dict.text":
      "Diccionario v1.1.0 con 13 temas. La vista del tablero aplica límites de palabra, excluye «order» como fórmula de «Executive Order» y los términos genéricos de identidad nacional («American», «America», «national», «nation»), agrupa variantes superficiales y retira vocabulario de plantilla. Los conteos originales se conservan en el manifiesto.",
    "method.co.title": "Co-ocurrencia y Sankey",
    "method.co.text":
      "Una arista cuenta unidades donde ambos temas están presentes. NPMI normaliza por la frecuencia de cada tema. El Sankey muestra volumen tipo de documento → tema; no es una dirección temporal.",
    "method.limits.title": "Límites",
    "method.limits.text":
      "La frecuencia léxica no mide intención, postura ni ideología. La muestra es un censo de documentos textuales oficiales, no de toda la comunicación política. Los videos sin transcripción quedan fuera. La extracción automática puede contener errores de parsing; se marcan y se pueden auditar.",
    "method.reuse.title": "Datos y atribución",
    "method.reuse.text":
      "Código MIT. Textos y marcas pertenecen a sus fuentes. Este sitio publica agregados, metadatos y enlaces; no sustituye la lectura de los originales.",
    "method.manifest": "Manifiesto",
    "method.corpusjson": "Corpus (JSON)",
    "method.corpus.text":
      "{docs} documentos analizados de {discovered} descubiertos; {eligible} elegibles; {words} palabras en {units} unidades. Corte {cutoff}. Fuente: {source}.",
    "footer.line":
      "Laboratorio cuantitativo de lenguaje. Documentación en español; corpus en inglés.",
    "footer.version": "Versión {version}",
  },
  en: {
    skip: "Skip to content",
    "nav.map": "Map",
    "nav.vocab": "Vocabulary",
    "nav.flows": "Flows",
    "nav.types": "Types",
    "nav.time": "Time",
    "nav.docs": "Documents",
    "nav.method": "Method",
    "hero.expedient": "Dossier 01",
    "hero.corpus": "Corpus v2",
    "hero.date": "Cut-off 30 Nov 2026",
    "hero.title": "Gender, family and the body in official communication",
    "hero.deck":
      "A traceable map of how sex, family and the body are named in documents published by the White House. Lexical frequency, not intent.",
    "hero.stat.docs": "documents",
    "hero.stat.eligible": "analysable",
    "hero.stat.words": "words",
    "hero.stat.mentions": "lexical mentions",
    "hero.stat.themes": "themes",
    "hero.scope.tag": "Scope",
    "hero.scope.text":
      "Census corpus of official textual documents. It includes signed orders, fact sheets, releases, statements and the few available transcripts. Videos without a transcript are not analysed.",
    "graph.title": "Theme map",
    "graph.deck":
      "Two themes are linked when they appear in the same analysis unit. Node size shows in how many units a theme appears; edge width shows how many units they share.",
    "graph.search": "Search theme",
    "graph.type": "Document type",
    "graph.threshold": "Co-occurrence threshold",
    "graph.metric": "Metric",
    "graph.metric.weight": "Count",
    "graph.metric.npmi": "NPMI",
    "graph.reset": "Reset",
    "graph.note":
      "An edge means co-presence in the same unit; it does not imply causation, direction or intent. Positions are fixed so filters can be compared.",
    "graph.inspector.empty":
      "Select a theme to see its family, terms and documents.",
    "graph.table": "View node and edge table",
    "table.theme": "Theme",
    "table.family": "Family",
    "table.units": "Units",
    "table.mentions": "Mentions",
    "table.type": "Type",
    "table.themeCol": "Theme",
    "graph.all": "All",
    "graph.family": "Family",
    "graph.units": "units",
    "graph.mentions": "mentions",
    "graph.docs": "documents",
    "graph.terms": "Associated terms",
    "graph.openDocs": "View theme documents",
    "graph.clear": "Clear selection",
    "graph.empty": "No co-occurrences above this threshold for the current filter.",
    "cloud.title": "Vocabulary",
    "cloud.deck":
      "Size is proportional to dictionary term frequency, not analytical importance. The ranking is the precise reading; the cloud is the quick one.",
    "cloud.view.cloud": "Cloud",
    "cloud.view.rank": "Ranking",
    "cloud.note":
      "Template wording is excluded and surface variants (woman/women) are grouped. Exact counts are in the ranking and downloadable table.",
    "cloud.top": "Top terms",
    "cloud.filter.all": "All themes",
    "cloud.filter.theme": "Theme: {theme}",
    "cloud.filter.type": "Type: {type}",
    "sankey.title": "Mention flows",
    "sankey.deck":
      "Volume of mentions from document type to each theme. The direction is hierarchical and descriptive: it is not a temporal sequence or a causal relation.",
    "sankey.topn": "Visible themes",
    "sankey.all": "All",
    "sankey.table": "View table",
    "sankey.note":
      "Width is the sum of term frequencies for that theme in that document type. Types with less than 1% of mentions are grouped as “Other types”; the table shows the detail. A theme can receive mentions from several types; totals are not people or unique documents.",
    "heatmap.title": "Document type × theme",
    "heatmap.deck":
      "Mention density per 1,000 words. It compares documents of different lengths without confusing volume with emphasis.",
    "heatmap.note":
      "Empty cells mean zero recorded mentions, not absence of discourse. Themes are not mutually exclusive.",
    "time.title": "Time",
    "time.deck":
      "Analysable documents per month. No trend line is drawn: official publication is irregular and does not measure public opinion.",
    "time.legend.total": "Total documents",
    "time.legend.eligible": "Analysable",
    "docs.title": "Documents",
    "docs.deck":
      "Traceability index. Every row links to the original source. Full text is not reproduced on this site.",
    "docs.search": "Search title or speaker",
    "docs.more": "Load more",
    "docs.count": "{n} of {total} documents",
    "docs.none": "No documents match this filter.",
    "method.title": "Method and limits",
    "method.deck":
      "Every number on this page is reproducible from the data files and the version manifest. What follows is the fine print, written large.",
    "method.corpus.title": "Corpus",
    "method.seg.title": "Analysis unit",
    "method.seg.text":
      "Units of 120–220 words built from complete sentences; a sentence is never cut unless it exceeds the maximum. Each unit keeps document, date, type and speaker.",
    "method.dict.title": "Dictionary and cleaned view",
    "method.dict.text":
      "Dictionary v1.1.0 with 13 themes. The dashboard view applies word boundaries, excludes “order” as part of “Executive Order” and generic national-identity terms (“American”, “America”, “national”, “nation”), groups surface variants and removes template vocabulary. Original counts remain in the manifest.",
    "method.co.title": "Co-occurrence and Sankey",
    "method.co.text":
      "An edge counts units where both themes are present. NPMI normalises by each theme’s frequency. The Sankey shows volume from document type to theme; it is not a temporal direction.",
    "method.limits.title": "Limits",
    "method.limits.text":
      "Lexical frequency does not measure intent, stance or ideology. The sample is a census of official textual documents, not all political communication. Videos without transcripts are excluded. Automatic extraction may contain parsing errors; they are flagged and auditable.",
    "method.reuse.title": "Data and attribution",
    "method.reuse.text":
      "MIT code. Texts and marks belong to their sources. This site publishes aggregates, metadata and links; it does not replace reading the originals.",
    "method.manifest": "Manifest",
    "method.corpusjson": "Corpus (JSON)",
    "method.corpus.text":
      "{docs} analysed documents out of {discovered} discovered; {eligible} eligible; {words} words in {units} units. Cut-off {cutoff}. Source: {source}.",
    "footer.line":
      "Quantitative language laboratory. Documentation in Spanish; corpus in English.",
    "footer.version": "Version {version}",
  },
};

let current: Locale = "es";

export function getLocale(): Locale {
  return current;
}

export function t(key: string, vars: Record<string, string | number> = {}): string {
  let value = messages[current][key] ?? messages.es[key] ?? key;
  for (const [name, replacement] of Object.entries(vars)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}

export function setLocale(locale: Locale): void {
  current = locale;
  document.documentElement.lang = locale;
  document.title =
    locale === "es"
      ? "VoxiTech AI Lab — Género, familia y cuerpo en la comunicación oficial"
      : "VoxiTech AI Lab — Gender, family and the body in official communication";
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (key) element.textContent = t(key);
  });
  document.querySelectorAll<HTMLInputElement>("[data-i18n-placeholder]").forEach((element) => {
    const key = element.dataset.i18nPlaceholder;
    if (key) element.placeholder = t(key);
  });
  document.querySelectorAll<HTMLElement>("[data-lang]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === locale));
  });
  document.dispatchEvent(new CustomEvent("localechange", { detail: locale }));
}

export function initLocale(): void {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("lang");
  const stored = window.localStorage.getItem("voxitech-lang");
  const locale: Locale = fromUrl === "en" || fromUrl === "es" ? fromUrl : stored === "en" ? "en" : "es";
  setLocale(locale);
}
