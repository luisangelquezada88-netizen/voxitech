import type { FilterState } from "./types";

export const state: FilterState = {
  theme: null,
  type: "all",
  threshold: 50,
  metric: "weight",
};

export function updateState(patch: Partial<FilterState>, syncUrl = true): void {
  Object.assign(state, patch);
  if (syncUrl) syncUrlState();
  document.dispatchEvent(new CustomEvent("statechange", { detail: { ...state } }));
}

export function initStateFromUrl(): void {
  const params = new URLSearchParams(window.location.search);
  const theme = params.get("theme");
  const type = params.get("type");
  const threshold = Number(params.get("t"));
  const metric = params.get("metric");
  if (theme) state.theme = theme;
  if (type) state.type = type;
  if (Number.isFinite(threshold) && threshold >= 1 && threshold <= 20) state.threshold = threshold;
  if (metric === "npmi" || metric === "weight") state.metric = metric;
}

export function syncUrlState(): void {
  const params = new URLSearchParams(window.location.search);
  if (state.theme) params.set("theme", state.theme);
  else params.delete("theme");
  if (state.type !== "all") params.set("type", state.type);
  else params.delete("type");
  if (state.threshold !== 50) params.set("t", String(state.threshold));
  else params.delete("t");
  if (state.metric !== "weight") params.set("metric", state.metric);
  else params.delete("metric");
  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", next);
}
