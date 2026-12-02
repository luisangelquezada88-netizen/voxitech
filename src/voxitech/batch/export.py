"""Export corpus-v2 tables to static JSON for the dashboard."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import yaml

from voxitech.batch.build import PROJECT_CONFIG, load_dashboard_config
from voxitech.batch.paths import ProjectPaths, project_paths
from voxitech.utils.logging import get_logger

logger = get_logger()


def _read(path: Path) -> pd.DataFrame:
    return pd.read_parquet(path)


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _json_default(value: Any) -> Any:
    if hasattr(value, "item"):
        return value.item()
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return str(value)


def export_site(paths: ProjectPaths, out_dir: str | Path = "web/public/data") -> dict[str, Path]:
    """Write the JSON contract consumed by the static site."""
    config = load_dashboard_config()
    output = Path(out_dir)
    output.mkdir(parents=True, exist_ok=True)

    documents = _read(paths.processed / "documents.parquet")
    units = _read(paths.processed / "units.parquet")
    mentions = _read(paths.processed / "mentions.parquet")
    themes = _read(paths.processed / "themes.parquet")
    edges = _read(paths.processed / "edges.parquet")
    terms = _read(paths.processed / "terms.parquet")
    sankey = _read(paths.processed / "sankey.parquet")
    by_month = _read(paths.processed / "by_month.parquet")
    summary = json.loads((paths.processed / "build_summary.json").read_text(encoding="utf-8"))

    theme_order = themes["theme"].tolist()
    theme_labels = config["theme_labels"]
    family_labels = config["theme_families"]
    type_labels = config["document_type_groups"]

    theme_records = []
    for row in themes.to_dict(orient="records"):
        family = row["family"]
        theme_records.append(
            {
                "id": row["theme"],
                "label_es": row["label_es"],
                "label_en": row["label_en"],
                "family": family,
                "family_label_es": family_labels.get(family, {}).get("es", family),
                "family_label_en": family_labels.get(family, {}).get("en", family),
                "mentions_total": int(row["mentions_total"]),
                "mentions_unique": int(row["mentions_unique"]),
                "units": int(row["units_present"]),
                "documents": int(row["documents_present"]),
                "density": float(row["density_per_1k"]),
            }
        )

    family_records = [
        {
            "id": family_id,
            "label_es": family.get("es", family_id),
            "label_en": family.get("en", family_id),
            "themes": family.get("themes", []),
        }
        for family_id, family in family_labels.items()
    ]

    type_records = []
    for group_id, group in type_labels.items():
        type_rows = documents[
            (documents["document_type_group"] == group_id) & (documents["analysis_eligible"])
        ]
        type_records.append(
            {
                "id": group_id,
                "label_es": group.get("es", group_id),
                "label_en": group.get("en", group_id),
                "documents": int(len(type_rows)),
                "words": int(type_rows["word_count"].sum()),
            }
        )

    document_records = []
    for row in documents.to_dict(orient="records"):
        document_records.append(
            {
                "id": row["document_id"],
                "url": row["url"],
                "title": row["title"],
                "date": row["date"],
                "month": row["month"],
                "type_group": row["document_type_group"],
                "attribution": row["attribution_type"],
                "speaker": row["speaker"],
                "words": int(row["word_count"]),
                "eligible": bool(row["analysis_eligible"]),
            }
        )

    theme_index = {theme: index for index, theme in enumerate(theme_order)}
    document_index = {
        document["id"]: index for index, document in enumerate(document_records)
    }
    unit_themes: dict[str, list[str]] = {}
    for unit_id, group in mentions.groupby("unit_id"):
        unit_themes[unit_id] = sorted(group["theme"].unique().tolist())
    compact_units = []
    for row in units.to_dict(orient="records"):
        mask = 0
        for theme in unit_themes.get(row["unit_id"], []):
            mask |= 1 << theme_index[theme]
        compact_units.append(
            [document_index.get(row["document_id"], -1), int(row["word_count"]), mask]
        )

    graph = {
        "nodes": [
            {
                "id": theme["id"],
                "label_es": theme["label_es"],
                "label_en": theme["label_en"],
                "family": theme["family"],
                "units": theme["units"],
                "mentions": theme["mentions_total"],
            }
            for theme in theme_records
        ],
        "edges": [
            {
                "source": row["source"],
                "target": row["target"],
                "weight": int(row["weight"]),
                "npmi": float(row["npmi"]),
            }
            for row in edges.to_dict(orient="records")
        ],
        "meta": {
            "unit": "sentence-aware unit (120-220 words)",
            "weight": "units where both themes are present",
            "default_threshold": 3,
            "recommended_threshold": int(edges["weight"].quantile(0.75)) if len(edges) else 3,
            "max_weight": int(edges["weight"].max()) if len(edges) else 1,
            "units": int(summary["units"]),
        },
    }

    sankey_nodes = [
        {"id": group["id"], "label_es": group["label_es"], "label_en": group["label_en"], "kind": "type"}
        for group in type_records
    ] + [
        {"id": theme["id"], "label_es": theme["label_es"], "label_en": theme["label_en"], "kind": "theme"}
        for theme in theme_records
    ]
    sankey_links = [
        {"source": row["document_type_group"], "target": row["theme"], "value": int(row["value"])}
        for row in sankey.to_dict(orient="records")
    ]

    timeline_rows = []
    for month, group in by_month.groupby("month"):
        counts = {row["theme"]: int(row["frequency"]) for row in group.to_dict(orient="records")}
        timeline_rows.append({"month": month, "themes": counts})
    timeline_rows.sort(key=lambda item: item["month"])

    corpus = {
        "project": {
            "id": config["project"]["id"],
            "name_es": config["project"]["name_es"],
            "name_en": config["project"]["name_en"],
            "description_es": config["project"]["description_es"],
            "description_en": config["project"]["description_en"],
            "cutoff": config["project"]["cutoff"],
            "source": config["project"]["source"],
        },
        "themes": theme_records,
        "families": family_records,
        "types": type_records,
        "documents": document_records,
    }

    # Unique frequency by document-type group, used by the cloud filter.
    by_type_unique = (
        mentions.groupby(["lemma", "document_type_group", "unit_id"])["frequency"]
        .max()
        .groupby(level=[0, 1])
        .sum()
    )
    terms_by_type: dict[str, dict[str, int]] = {}
    for (lemma, group_id), value in by_type_unique.items():
        terms_by_type.setdefault(str(lemma), {})[str(group_id)] = int(value)

    terms_payload = {
        "terms": [
            {
                "lemma": row["lemma"],
                "display": row["display"],
                "frequency": int(row["frequency"]),
                "units": int(row["units_present"]),
                "documents": int(row["documents_present"]),
                "themes": list(row["themes"]) if not isinstance(row["themes"], str) else row["themes"],
                "by_type": terms_by_type.get(str(row["lemma"]), {}),
            }
            for row in terms.to_dict(orient="records")
        ],
        "stoplist": config["dashboard_view"].get("cloud_stoplist", []),
    }

    payloads = {
        "corpus.json": corpus,
        "units.json": {"themes": theme_order, "units": compact_units},
        "graph.json": graph,
        "sankey.json": {"nodes": sankey_nodes, "links": sankey_links},
        "terms.json": terms_payload,
        "timeline.json": {"months": timeline_rows},
    }

    written: dict[str, Path] = {}
    for name, payload in payloads.items():
        path = output / name
        path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        written[name] = path

    manifest = {
        "schema_version": "1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "project": config["project"]["id"],
        "cutoff": config["project"]["cutoff"],
        "source": config["project"]["source"],
        "method": {
            "dictionary": config["dictionary"],
            "view": config["dashboard_view"],
            "segmentation": "sentence-aware 120-220 words",
            "cooccurrence": "theme presence in same unit; raw weight and NPMI",
            "sankey": "document type -> theme mention volume; not temporal direction",
        },
        "counts": summary,
        "files": {name: {"bytes": path.stat().st_size, "sha256": _sha256(path)} for name, path in written.items()},
        "warnings": [
            "Frecuencia léxica no equivale a intención, postura o ideología.",
            "La co-presencia temática no implica relación causal ni dirección.",
            "El corpus incluye documentos institucionales y legales, no solo discursos orales.",
            "Los videos sin transcripción no se analizan; se inventarían aparte.",
        ],
    }
    manifest_path = output / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    written["manifest.json"] = manifest_path

    total_bytes = sum(path.stat().st_size for path in written.values())
    logger.info("Export completado: {n} archivos, {kb:.1f} KB", n=len(written), kb=total_bytes / 1024)
    return written
