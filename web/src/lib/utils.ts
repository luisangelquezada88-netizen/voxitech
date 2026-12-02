import type { Locale } from "../i18n";

export const FAMILY_COLORS: Record<string, string> = {
  body_gender: "#e07a5f",
  family_childhood: "#79b8ae",
  politics_legitimation: "#d8b45a",
  other: "#b9ae9a",
};

export const TYPE_COLORS: Record<string, string> = {
  presidential_action: "#a63a26",
  fact_sheet: "#1f5b58",
  release: "#8a6a1f",
  briefing_or_statement: "#5f574b",
  remarks: "#c45a42",
  other: "#b9ae98",
};

export function formatNumber(value: number, locale: Locale = "es"): string {
  return new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-US").format(value);
}

export function formatDate(date: string, locale: Locale = "es"): string {
  if (!date) return "—";
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.valueOf())) return date;
  return new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

export function formatMonth(month: string, locale: Locale = "es"): string {
  if (!month) return "—";
  const parsed = new Date(`${month}-01T00:00:00`);
  if (Number.isNaN(parsed.valueOf())) return month;
  return new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
    year: "2-digit",
    month: "short",
  }).format(parsed);
}

/** Deterministic PRNG for reproducible cloud layouts. */
export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function truncate(value: string, length = 90): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
