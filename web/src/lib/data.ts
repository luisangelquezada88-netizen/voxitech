import type { AppData } from "./types";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

async function getJson<T>(name: string): Promise<T> {
  const response = await fetch(`${base}/data/${name}`, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`No se pudo cargar ${name} (${response.status})`);
  }
  return (await response.json()) as T;
}

export async function loadData(): Promise<AppData> {
  const [corpus, rawUnits, graph, sankey, terms, timeline, manifest] = await Promise.all([
    getJson<AppData["corpus"]>("corpus.json"),
    getJson<{ themes: string[]; units: [number, number, number][] }>("units.json"),
    getJson<AppData["graph"]>("graph.json"),
    getJson<AppData["sankey"]>("sankey.json"),
    getJson<AppData["terms"]>("terms.json"),
    getJson<AppData["timeline"]>("timeline.json"),
    getJson<AppData["manifest"]>("manifest.json"),
  ]);
  const units = {
    units: rawUnits.units.map(([docIndex, words, mask], index) => ({
      id: String(index),
      doc: corpus.documents[docIndex]?.id ?? "",
      i: index,
      w: words,
      t: rawUnits.themes.filter((_, bit) => (mask & (1 << bit)) !== 0),
    })),
  };
  return { corpus, units, graph, sankey, terms, timeline, manifest };
}
