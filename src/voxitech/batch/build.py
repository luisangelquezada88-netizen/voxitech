"""Build corpus v2 tables: documents, units, mentions and aggregates."""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from dataclasses import replace
from pathlib import Path
from typing import Any

import pandas as pd
import yaml

from voxitech.batch.paths import ProjectPaths
from voxitech.batch.registry import CorpusRegistry
from voxitech.topic_detection.dictionary import (
    DictionaryConfig,
    DictionaryLoader,
    DictionaryTheme,
)
from voxitech.topic_detection.matcher import DictionaryMatcher
from voxitech.utils.ids import unit_id_from_document
from voxitech.utils.logging import get_logger

logger = get_logger()

PROJECT_CONFIG = Path("config/projects/trump_gender_2025_2026_v2.yaml")

SENTENCE_RE = re.compile(r"(?<=[.!?])\s+(?=[A-Z\"“'(\[])")


def load_dashboard_config(path: str | Path = PROJECT_CONFIG) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def _doc_type_group(document_type: str, groups: dict[str, Any]) -> str:
    for group_id, group in groups.items():
        if document_type in group.get("types", []):
            return group_id
    return "other"


def _theme_family(theme_id: str, families: dict[str, Any]) -> str:
    for family_id, family in families.items():
        if theme_id in family.get("themes", []):
            return family_id
    return "other"


def split_sentences(text: str) -> list[str]:
    """Split on sentence punctuation, keeping the punctuation."""
    compact = " ".join(text.split())
    if not compact:
        return []
    parts = SENTENCE_RE.split(compact)
    return [part.strip() for part in parts if part.strip()]


def sentence_units(text: str, min_words: int = 120, max_words: int = 220) -> list[str]:
    """Accumulate whole sentences into analysis units.

    Units never split a sentence unless a single sentence exceeds max_words.
    This is deliberately different from the Phase 1 200-word hard window.
    """
    sentences = split_sentences(text)
    units: list[str] = []
    current: list[str] = []
    current_words = 0

    def flush() -> None:
        nonlocal current, current_words
        if current:
            units.append(" ".join(current))
            current = []
            current_words = 0

    for sentence in sentences:
        words = len(sentence.split())
        if words > max_words:
            flush()
            tokens = sentence.split()
            for start in range(0, len(tokens), max_words):
                units.append(" ".join(tokens[start : start + max_words]))
            continue
        if current and current_words + words > max_words:
            flush()
        current.append(sentence)
        current_words += words
        if current_words >= min_words and current_words + words > max_words:
            flush()

    flush()
    if len(units) > 1 and len(units[-1].split()) < 40:
        units[-2] = units[-2] + " " + units[-1]
        units.pop()
    return units


def _filtered_dictionary(config: dict[str, Any]) -> DictionaryConfig:
    base = DictionaryLoader().load(config["dictionary"]["path"])
    excluded: dict[str, set[str]] = {
        theme: {term.lower() for term in terms}
        for theme, terms in config.get("dashboard_view", {})
        .get("exclude_terms", {})
        .items()
    }
    themes: list[DictionaryTheme] = []
    for theme in base.themes:
        banned = excluded.get(theme.id, set())
        terms = [term for term in theme.terms if term.lower() not in banned]
        themes.append(
            DictionaryTheme(
                id=theme.id,
                label=theme.label,
                terms=terms,
                exclusion_terms=theme.exclusion_terms,
            )
        )
    return replace(base, themes=themes, id=f"{base.id}_dashboard", version=f"{base.version}+dashboard")


def _duplicate_flags(docs: list[dict[str, Any]]) -> set[str]:
    seen: dict[str, str] = {}
    duplicates: set[str] = set()
    for doc in docs:
        clean_hash = doc.get("clean_hash") or ""
        if not clean_hash:
            continue
        if clean_hash in seen:
            duplicates.add(doc["document_id"])
        else:
            seen[clean_hash] = doc["document_id"]
    return duplicates


def build_tables(paths: ProjectPaths) -> dict[str, Any]:
    """Build and persist the corpus-v2 analytical tables."""
    config = load_dashboard_config()
    registry = CorpusRegistry(paths.registry)
    docs = [doc for doc in registry.all() if doc["status"] == "parsed"]
    if not docs:
        raise RuntimeError("No hay documentos parseados. Ejecuta `corpus parse` primero.")

    duplicates = _duplicate_flags(docs)
    doc_rows: list[dict[str, Any]] = []
    unit_rows: list[dict[str, Any]] = []
    matcher = DictionaryMatcher(_filtered_dictionary(config))

    for doc in docs:
        quality_flags = json.loads(doc.get("quality_flags") or "[]")
        eligible = (
            doc["document_id"] not in duplicates
            and int(doc.get("word_count") or 0) >= 100
            and (doc.get("language") or "") == "en"
            and "short_text" not in quality_flags
        )
        group = _doc_type_group(doc["document_type"], config["document_type_groups"])
        date = doc.get("date") or doc.get("date_guess") or ""
        month = date[:7] if date else ""
        doc_rows.append(
            {
                "document_id": doc["document_id"],
                "url": doc["url"],
                "section": doc["section"],
                "document_type": doc["document_type"],
                "document_type_group": group,
                "stratum": doc["stratum"],
                "attribution_type": doc["attribution_type"],
                "title": doc.get("title") or "",
                "speaker": doc.get("speaker") or "",
                "speaker_role": doc.get("speaker_role") or "",
                "date": date,
                "month": month,
                "word_count": int(doc.get("word_count") or 0),
                "language": doc.get("language") or "",
                "quality_flags": quality_flags,
                "is_duplicate": doc["document_id"] in duplicates,
                "analysis_eligible": eligible,
            }
        )
        if not eligible:
            continue
        clean_path = Path(doc.get("clean_path") or "")
        if not clean_path.exists():
            continue
        text = clean_path.read_text(encoding="utf-8")
        for index, unit_text in enumerate(sentence_units(text)):
            unit_rows.append(
                {
                    "unit_id": unit_id_from_document(doc["document_id"], index),
                    "document_id": doc["document_id"],
                    "unit_index": index,
                    "text": unit_text,
                    "word_count": len(unit_text.split()),
                    "document_type": doc["document_type"],
                    "document_type_group": group,
                    "stratum": doc["stratum"],
                    "date": date,
                    "month": month,
                    "speaker": doc.get("speaker") or "",
                    "title": doc.get("title") or "",
                }
            )

    documents = pd.DataFrame(doc_rows)
    units = pd.DataFrame(unit_rows)
    if units.empty:
        raise RuntimeError("No se generaron unidades analizables.")

    mentions_raw = matcher.match_units(
        [
            {
                "unit_id": row["unit_id"],
                "document_id": row["document_id"],
                "text": row["text"],
                "word_count": row["word_count"],
            }
            for row in units.to_dict(orient="records")
        ]
    )
    mentions = pd.DataFrame([mention.__dict__ for mention in mentions_raw])
    if mentions.empty:
        raise RuntimeError("No se detectaron menciones.")

    lemma_map = {
        key.lower(): value
        for key, value in config.get("dashboard_view", {}).get("lemma_map", {}).items()
    }
    mentions["lemma"] = mentions["term"].str.lower().map(lemma_map).fillna(mentions["term"].str.lower())
    family_map = {
        theme: _theme_family(theme, config["theme_families"]) for theme in mentions["theme"].unique()
    }
    mentions["theme_family"] = mentions["theme"].map(family_map)
    mentions["date"] = mentions["unit_id"].map(units.set_index("unit_id")["date"])
    mentions["month"] = mentions["unit_id"].map(units.set_index("unit_id")["month"])
    mentions["document_type_group"] = mentions["unit_id"].map(
        units.set_index("unit_id")["document_type_group"]
    )
    mentions["stratum"] = mentions["unit_id"].map(units.set_index("unit_id")["stratum"])

    # Theme-level aggregates.
    theme_rows: list[dict[str, Any]] = []
    total_words = int(units["word_count"].sum())
    labels = config["theme_labels"]
    for theme, group in mentions.groupby("theme"):
        unique = group.groupby(["unit_id", "lemma"])["frequency"].max().sum()
        theme_rows.append(
            {
                "theme": theme,
                "label_es": labels.get(theme, {}).get("es", theme),
                "label_en": labels.get(theme, {}).get("en", theme),
                "family": family_map.get(theme, "other"),
                "mentions_total": int(group["frequency"].sum()),
                "mentions_unique": int(unique),
                "units_present": int(group["unit_id"].nunique()),
                "documents_present": int(group["document_id"].nunique()),
                "density_per_1k": round(group["frequency"].sum() / total_words * 1000, 3),
            }
        )
    themes = pd.DataFrame(theme_rows).sort_values("mentions_total", ascending=False)

    # Co-occurrence at theme level: both themes present in the same unit.
    presence = mentions.groupby(["unit_id", "theme"]).size().unstack(fill_value=0)
    presence = (presence > 0).astype(int)
    n_units = len(units)
    presence_counts = presence.sum()
    edge_rows: list[dict[str, Any]] = []
    theme_ids = list(presence.columns)
    for i, source in enumerate(theme_ids):
        for target in theme_ids[i + 1 :]:
            weight = int((presence[source] & presence[target]).sum())
            if weight == 0:
                continue
            p_ab = weight / n_units
            p_a = presence_counts[source] / n_units
            p_b = presence_counts[target] / n_units
            npmi = 0.0
            if p_ab > 0 and p_a > 0 and p_b > 0:
                npmi = math.log(p_ab / (p_a * p_b)) / (-math.log(p_ab)) if p_ab < 1 else 1.0
            edge_rows.append(
                {
                    "source": source,
                    "target": target,
                    "weight": weight,
                    "npmi": round(max(-1.0, min(1.0, npmi)), 4),
                    "source_units": int(presence_counts[source]),
                    "target_units": int(presence_counts[target]),
                }
            )
    edges = pd.DataFrame(edge_rows).sort_values("weight", ascending=False)

    # Term cloud: deduplicate cross-theme duplicates by unit+lemma.
    term_rows: list[dict[str, Any]] = []
    for lemma, group in mentions.groupby("lemma"):
        unique = group.groupby("unit_id")["frequency"].max()
        term_rows.append(
            {
                "lemma": lemma,
                "display": group["term"].iloc[0],
                "themes": sorted(group["theme"].unique().tolist()),
                "frequency": int(unique.sum()),
                "units_present": int(unique.shape[0]),
                "documents_present": int(group["document_id"].nunique()),
            }
        )
    terms = pd.DataFrame(term_rows).sort_values("frequency", ascending=False)

    # Sankey: document-type group -> theme (mention volume).
    sankey = (
        mentions.groupby(["document_type_group", "theme"])["frequency"]
        .sum()
        .reset_index()
        .rename(columns={"frequency": "value"})
    )

    # Theme by document type, month and stratum.
    by_type = (
        mentions.groupby(["document_type_group", "theme"])["frequency"]
        .sum()
        .reset_index()
    )
    by_month = mentions.groupby(["month", "theme"])["frequency"].sum().reset_index()
    by_stratum = mentions.groupby(["stratum", "theme"])["frequency"].sum().reset_index()

    paths.processed.mkdir(parents=True, exist_ok=True)
    tables = {
        "documents": (documents, paths.processed / "documents.parquet"),
        "units": (units, paths.processed / "units.parquet"),
        "mentions": (mentions, paths.processed / "mentions.parquet"),
        "themes": (themes, paths.processed / "themes.parquet"),
        "edges": (edges, paths.processed / "edges.parquet"),
        "terms": (terms, paths.processed / "terms.parquet"),
        "sankey": (sankey, paths.processed / "sankey.parquet"),
        "by_type": (by_type, paths.processed / "by_type.parquet"),
        "by_month": (by_month, paths.processed / "by_month.parquet"),
        "by_stratum": (by_stratum, paths.processed / "by_stratum.parquet"),
    }
    for frame, path in tables.values():
        frame.to_parquet(path, index=False)

    summary = {
        "documents_total": int(len(documents)),
        "documents_discovered": int(registry.stats()["total"]),
        "documents_eligible": int(documents["analysis_eligible"].sum()),
        "documents_duplicates": int(documents["is_duplicate"].sum()),
        "units": int(len(units)),
        "words": int(units["word_count"].sum()),
        "mentions_rows": int(len(mentions)),
        "mentions_total": int(mentions["frequency"].sum()),
        "themes": int(themes.shape[0]),
        "edges": int(len(edges)),
        "terms": int(len(terms)),
        "by_status": registry.stats()["by_status"],
    }
    (paths.processed / "build_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    logger.info("Build completado: {summary}", summary=summary)
    return summary
