export interface Theme {
  id: string;
  label_es: string;
  label_en: string;
  family: string;
  family_label_es: string;
  family_label_en: string;
  mentions_total: number;
  mentions_unique: number;
  units: number;
  documents: number;
  density: number;
}

export interface Family {
  id: string;
  label_es: string;
  label_en: string;
  themes: string[];
}

export interface DocumentType {
  id: string;
  label_es: string;
  label_en: string;
  documents: number;
  words: number;
}

export interface DocumentRecord {
  id: string;
  url: string;
  title: string;
  date: string;
  month: string;
  type_group: string;
  attribution: string;
  speaker: string;
  words: number;
  eligible: boolean;
}

export interface CorpusData {
  project: {
    id: string;
    name_es: string;
    name_en: string;
    description_es: string;
    description_en: string;
    cutoff: string;
    source: string;
  };
  themes: Theme[];
  families: Family[];
  types: DocumentType[];
  documents: DocumentRecord[];
}

export interface UnitRecord {
  id: string;
  doc: string;
  i: number;
  w: number;
  t: string[];
}

export interface GraphNode {
  id: string;
  label_es: string;
  label_en: string;
  family: string;
  units: number;
  mentions: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  npmi: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  meta: {
    unit: string;
    weight: string;
    default_threshold: number;
    recommended_threshold: number;
    max_weight: number;
    units: number;
  };
}

export interface SankeyNode {
  id: string;
  label_es: string;
  label_en: string;
  kind: "type" | "theme";
}

export interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

export interface SankeyData {
  nodes: SankeyNode[];
  links: SankeyLink[];
}

export interface Term {
  lemma: string;
  display: string;
  frequency: number;
  units: number;
  documents: number;
  themes: string[];
  by_type: Record<string, number>;
}

export interface TermsData {
  terms: Term[];
  stoplist: string[];
}

export interface TimelineMonth {
  month: string;
  themes: Record<string, number>;
}

export interface TimelineData {
  months: TimelineMonth[];
}

export interface Manifest {
  schema_version: string;
  generated_at: string;
  project: string;
  cutoff: string;
  source: string;
  counts: {
    documents_total: number;
    documents_discovered: number;
    documents_eligible: number;
    documents_duplicates: number;
    units: number;
    words: number;
    mentions_rows: number;
    mentions_total: number;
    themes: number;
    edges: number;
    terms: number;
  };
}

export interface AppData {
  corpus: CorpusData;
  units: { units: UnitRecord[] };
  graph: GraphData;
  sankey: SankeyData;
  terms: TermsData;
  timeline: TimelineData;
  manifest: Manifest;
}

export interface FilterState {
  theme: string | null;
  type: string;
  threshold: number;
  metric: "weight" | "npmi";
}
