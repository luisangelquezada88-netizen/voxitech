"""Discover candidate documents from the White House sitemaps.

Only metadata is collected here; article bodies are fetched in a later stage.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse, urlunparse

import pandas as pd
import requests

from voxitech.batch.paths import ProjectPaths
from voxitech.utils.ids import document_id_from_url
from voxitech.utils.logging import get_logger

logger = get_logger()

SITEMAP_INDEX = "https://www.whitehouse.gov/sitemap_index.xml"
USER_AGENT = "VoxiTech Lab AI research (contacto: investigador@example.com)"
NS = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}

SECTION_TYPES = {
    "presidential-actions": "presidential_action",
    "fact-sheets": "fact_sheet",
    "releases": "release",
    "briefings-statements": "briefing_or_statement",
    "remarks": "remarks",
    "research": "research",
    "news": "news",
}

ATTRIBUTION_BY_SECTION = {
    "presidential-actions": "signed_document",
    "fact-sheets": "institutional_statement",
    "releases": "institutional_statement",
    "briefings-statements": "institutional_statement",
    "remarks": "verbatim_speaker",
    "research": "institutional_statement",
    "news": "institutional_statement",
}

STRATUM_BY_SECTION = {
    "remarks": "spoken_remarks_text",
    "presidential-actions": "institutional_text",
    "fact-sheets": "institutional_text",
    "releases": "institutional_text",
    "briefings-statements": "institutional_text",
    "research": "research",
    "news": "institutional_text",
}


@dataclass(frozen=True)
class DiscoveryConfig:
    since: str = "2025-01-20"
    until: str = "2026-11-30"
    timeout: int = 90


def normalize_url(url: str) -> str:
    """Canonicalise a URL for stable deduplication."""
    parsed = urlparse(url)
    path = parsed.path.rstrip("/") + "/"
    return urlunparse((parsed.scheme, parsed.netloc.lower(), path, "", "", ""))


def section_of(url: str) -> str | None:
    parts = [part for part in urlparse(url).path.split("/") if part]
    for part in parts:
        if part in SECTION_TYPES:
            return part
    return None


def date_from_url(url: str) -> str | None:
    match = re.search(r"/(20\d{2})/(\d{2})/", urlparse(url).path)
    if not match:
        return None
    return f"{match.group(1)}-{match.group(2)}-01"


def title_from_slug(url: str) -> str:
    slug = urlparse(url).path.rstrip("/").split("/")[-1]
    return slug.replace("-", " ").strip().capitalize()


def is_within_window(date_guess: str | None, since: str, until: str) -> bool:
    """Keep undated URLs (they are validated later) and dates in range."""
    if not date_guess:
        return True
    return since[:7] <= date_guess[:7] <= until[:7]


def _fetch_sitemap(session: requests.Session, url: str, timeout: int) -> bytes:
    response = session.get(url, timeout=timeout)
    response.raise_for_status()
    return response.content


def discover(config: DiscoveryConfig | None = None) -> pd.DataFrame:
    """Return a deduplicated dataframe of candidate documents."""
    config = config or DiscoveryConfig()
    session = requests.Session()
    session.headers.update({"User-Agent": USER_AGENT})

    index_xml = _fetch_sitemap(session, SITEMAP_INDEX, config.timeout)
    root = ET.fromstring(index_xml)
    sitemaps = [loc.text for loc in root.findall(".//sm:loc", NS) if loc.text]
    post_sitemaps = [url for url in sitemaps if "post-sitemap" in url]
    logger.info("Sitemaps de posts encontrados: {n}", n=len(post_sitemaps))

    rows: list[dict] = []
    for sitemap_url in post_sitemaps:
        xml = _fetch_sitemap(session, sitemap_url, config.timeout)
        sitemap_root = ET.fromstring(xml)
        for url_el in sitemap_root.findall(".//sm:url", NS):
            loc = url_el.findtext("sm:loc", namespaces=NS)
            lastmod = url_el.findtext("sm:lastmod", namespaces=NS)
            if not loc:
                continue
            section = section_of(loc)
            if section is None:
                continue
            date_guess = date_from_url(loc)
            if not is_within_window(date_guess, config.since, config.until):
                continue
            normalized = normalize_url(loc)
            rows.append(
                {
                    "document_id": document_id_from_url(normalized),
                    "url": normalized,
                    "section": section,
                    "document_type": SECTION_TYPES[section],
                    "stratum": STRATUM_BY_SECTION[section],
                    "attribution_type": ATTRIBUTION_BY_SECTION[section],
                    "date_guess": date_guess,
                    "lastmod": lastmod,
                    "title_guess": title_from_slug(normalized),
                    "is_remarks_slug": int("remarks" in normalized.lower()),
                    "sitemap": sitemap_url,
                }
            )

    frame = pd.DataFrame(rows)
    if frame.empty:
        return frame
    frame = frame.drop_duplicates(subset=["url"]).sort_values(
        ["date_guess", "url"], na_position="last"
    ).reset_index(drop=True)
    logger.info("URLs únicas descubiertas: {n}", n=len(frame))
    return frame


def write_discovery(frame: pd.DataFrame, paths: ProjectPaths) -> dict[str, Path]:
    """Persist discovery artefacts as Parquet and CSV."""
    paths.discovery.mkdir(parents=True, exist_ok=True)
    parquet_path = paths.discovery / "urls.parquet"
    csv_path = paths.discovery / "urls.csv"
    frame.to_parquet(parquet_path, index=False)
    frame.to_csv(csv_path, index=False, encoding="utf-8")
    return {"parquet": parquet_path, "csv": csv_path}
