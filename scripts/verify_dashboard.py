"""Verify that the dashboard JSON matches an independent recomputation.

This script intentionally reimplements the matching and co-occurrence logic
with plain regex instead of reusing DictionaryMatcher.
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import pandas as pd
import yaml

PROJECT = Path("data/projects/trump_gender_2025_2026_v2")
CONFIG = Path("config/projects/trump_gender_2025_2026_v2.yaml")
DATA = Path("web/public/data")


def fail(message: str) -> None:
    print(f"FAIL: {message}")
    sys.exit(1)


def main() -> None:
    config = yaml.safe_load(CONFIG.read_text(encoding="utf-8"))
    dictionary = yaml.safe_load(
        Path(config["dictionary"]["path"]).read_text(encoding="utf-8")
    )
    units = pd.read_parquet(PROJECT / "processed" / "units.parquet")
    mentions = pd.read_parquet(PROJECT / "processed" / "mentions.parquet")
    documents = pd.read_parquet(PROJECT / "processed" / "documents.parquet")
    edges = pd.read_parquet(PROJECT / "processed" / "edges.parquet")
    manifest = json.loads((DATA / "manifest.json").read_text(encoding="utf-8"))
    graph = json.loads((DATA / "graph.json").read_text(encoding="utf-8"))
    sankey = json.loads((DATA / "sankey.json").read_text(encoding="utf-8"))
    corpus = json.loads((DATA / "corpus.json").read_text(encoding="utf-8"))

    excluded = {
        theme: {term.lower() for term in terms}
        for theme, terms in config["dashboard_view"].get("exclude_terms", {}).items()
    }

    # 1. Recompute every mention from text with word boundaries.
    calculated: dict[tuple[str, str, str], int] = defaultdict(int)
    for row in units.to_dict(orient="records"):
        text = row["text"]
        for theme in dictionary["themes"]:
            banned = excluded.get(theme["id"], set())
            for term in theme["terms"]:
                if term.lower() in banned:
                    continue
                count = len(
                    re.findall(r"\b" + re.escape(term) + r"\b", text, flags=re.IGNORECASE)
                )
                if count:
                    calculated[(row["unit_id"], theme["id"], term)] += count

    observed = {
        (row.unit_id, row.theme, row.term): int(row.frequency)
        for row in mentions.itertuples()
    }
    if calculated != observed:
        missing = set(calculated) - set(observed)
        extra = set(observed) - set(calculated)
        mismatched = [key for key in set(calculated) & set(observed) if calculated[key] != observed[key]]
        fail(
            f"mentions mismatch: missing={len(missing)} extra={len(extra)} "
            f"mismatched={len(mismatched)}"
        )
    print(f"PASS mentions: {len(observed)} rows, {sum(observed.values())} occurrences")

    # 2. Theme totals.
    theme_totals = mentions.groupby("theme")["frequency"].sum().to_dict()
    for theme in corpus["themes"]:
        if int(theme["mentions_total"]) != int(theme_totals.get(theme["id"], 0)):
            fail(f"theme total mismatch: {theme['id']}")
    print("PASS theme totals")

    # 3. Co-occurrence edges from unit-theme presence.
    presence = mentions.groupby(["unit_id", "theme"]).size().unstack(fill_value=0)
    presence = (presence > 0).astype(int)
    n = len(units)
    expected_edges = {}
    for i, source in enumerate(presence.columns):
        for target in list(presence.columns)[i + 1 :]:
            weight = int((presence[source] & presence[target]).sum())
            if weight:
                expected_edges[(source, target)] = weight
    for edge in graph["edges"]:
        key = (edge["source"], edge["target"])
        if expected_edges.get(key) != edge["weight"]:
            fail(f"edge mismatch: {key}")
    if len(graph["edges"]) != len(expected_edges):
        fail("edge count mismatch")
    print(f"PASS edges: {len(expected_edges)}")

    # 4. Sankey links.
    expected_links = (
        mentions.groupby(["document_type_group", "theme"])["frequency"].sum().to_dict()
    )
    for link in sankey["links"]:
        key = (link["source"], link["target"])
        if expected_links.get(key, 0) != link["value"]:
            fail(f"sankey mismatch: {key}")
    print(f"PASS sankey: {len(sankey['links'])} links")

    # 5. Counts.
    counts = manifest["counts"]
    if counts["documents_total"] != len(documents):
        fail("document count mismatch")
    if counts["documents_discovered"] < len(documents):
        fail("discovered count smaller than parsed")
    if counts["units"] != len(units):
        fail("unit count mismatch")
    if counts["mentions_total"] != sum(observed.values()):
        fail("mention total mismatch")
    print(f"PASS counts: {counts['documents_total']} docs, {counts['units']} units")

    # 6. Manifest hashes exist and match file sizes.
    for name, meta in manifest["files"].items():
        path = DATA / name
        if not path.exists():
            fail(f"missing file: {name}")
        if path.stat().st_size != meta["bytes"]:
            fail(f"size mismatch: {name}")
    print("PASS manifest files")
    print("OK")


if __name__ == "__main__":
    main()
