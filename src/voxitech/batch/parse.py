"""Parse raw White House HTML into clean text and metadata."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

from bs4 import BeautifulSoup

from voxitech.batch.paths import ProjectPaths
from voxitech.batch.registry import CorpusRegistry
from voxitech.cleaning.language import detect_language
from voxitech.cleaning.normalizers import normalize_text
from voxitech.utils.hashing import sha256_text
from voxitech.utils.logging import get_logger

logger = get_logger()

BOILERPLATE_SELECTORS = [
    "script",
    "style",
    "nav",
    "header",
    "footer",
    "aside",
    "form",
    "noscript",
    ".menu",
    ".navigation",
    ".nav",
    ".advertisement",
    ".ad",
    ".sidebar",
    ".widget",
    ".social-share",
    ".share",
    ".cookie-banner",
    ".newsletter",
    ".related",
    ".related-articles",
    ".comments",
    ".search",
    ".breadcrumbs",
    ".wp-block-buttons",
]

SECTION_LABELS = {
    "briefings statements",
    "briefings & statements",
    "fact sheets",
    "presidential actions",
    "remarks",
    "releases",
    "research",
    "news",
}

DATE_RE = re.compile(
    r"\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2}\b"
)


@dataclass
class ParsedDocument:
    title: str
    speaker: str
    speaker_role: str
    date: str
    document_type: str
    attribution_type: str
    clean_text: str
    word_count: int
    language: str
    quality_flags: list[str]


def _clean_lines(text: str) -> str:
    lines: list[str] = []
    for raw_line in text.splitlines():
        line = " ".join(raw_line.split())
        if not line:
            continue
        lowered = line.lower().strip(" :")
        if lowered in SECTION_LABELS:
            continue
        if lowered in {"the white house", "share", "related", "menu", "search", "skip to content"}:
            continue
        if lowered.startswith("click to listen") or lowered == "notifications":
            continue
        lines.append(line)
    return "\n".join(lines)


def _title(soup: BeautifulSoup) -> str:
    h1 = soup.find("h1")
    if h1:
        return " ".join(h1.get_text(" ", strip=True).split())
    og = soup.find("meta", attrs={"property": "og:title"})
    if og and og.get("content"):
        return " ".join(str(og["content"]).split())
    if soup.title:
        return re.sub(r"\s*[–-]\s*The White House\s*$", "", soup.title.get_text(" ", strip=True))
    return ""


def _date(soup: BeautifulSoup, fallback: str | None) -> str:
    meta = soup.find("meta", attrs={"property": "article:published_time"})
    candidates: list[str] = []
    if meta and meta.get("content"):
        candidates.append(str(meta["content"]))
    for time_el in soup.find_all("time"):
        if time_el.get("datetime"):
            candidates.append(str(time_el["datetime"]))
    for candidate in candidates:
        try:
            return datetime.fromisoformat(candidate.replace("Z", "+00:00")).date().isoformat()
        except ValueError:
            continue
    text = soup.get_text(" ", strip=True)
    match = DATE_RE.search(text)
    if match:
        try:
            return datetime.strptime(match.group(0), "%B %d, %Y").date().isoformat()
        except ValueError:
            pass
    return fallback or ""


def _speaker(soup: BeautifulSoup, section: str, title: str, text: str) -> tuple[str, str]:
    lowered = title.lower()
    if section == "remarks":
        if "first lady" in lowered or "melania" in lowered:
            return "Melania Trump", "First Lady"
        if "vice president" in lowered or "jd vance" in lowered:
            return "JD Vance", "Vice President"
        return "Donald J. Trump", "President of the United States"
    if section == "presidential-actions":
        if "DONALD J. TRUMP" in text or "DONALD J. TRUMP" in title.upper():
            return "Donald J. Trump", "President of the United States"
        return "The White House", "Institution"
    if "first lady" in lowered or "melania" in lowered:
        return "Melania Trump", "First Lady"
    return "The White House", "Institution"


def _refine_type(section: str, title: str) -> str:
    lowered = title.lower()
    if section == "presidential-actions":
        if "proclamation" in lowered:
            return "proclamation"
        if "executive order" in lowered:
            return "executive_order"
        if "memorandum" in lowered:
            return "presidential_memorandum"
        return "presidential_action"
    return {
        "fact-sheets": "fact_sheet",
        "releases": "release",
        "briefings-statements": "briefing_or_statement",
        "remarks": "remarks",
        "research": "research",
        "news": "news",
    }.get(section, "other")


def parse_html(html: str, section: str, fallback_date: str | None = None) -> ParsedDocument:
    """Parse one White House HTML page into a normalised document."""
    soup = BeautifulSoup(html, "lxml")
    for selector in BOILERPLATE_SELECTORS:
        for element in soup.select(selector):
            element.decompose()

    title = _title(soup)
    date = _date(soup, fallback_date)

    main = (
        soup.find("article")
        or soup.find("main")
        or soup.select_one("[class*='entry-content']")
        or soup.body
        or soup
    )
    raw_text = main.get_text("\n", strip=True)
    clean_text = normalize_text(_clean_lines(raw_text))

    quality_flags: list[str] = []
    if len(clean_text) < 200:
        quality_flags.append("short_text")

    speaker, speaker_role = _speaker(soup, section, title, clean_text)
    document_type = _refine_type(section, title)

    if document_type in {"executive_order", "proclamation", "presidential_memorandum"}:
        attribution_type = "signed_document"
    elif document_type == "remarks":
        attribution_type = "verbatim_speaker"
    else:
        attribution_type = "institutional_statement"

    language = detect_language(clean_text[:4000]) if clean_text else "unknown"
    word_count = len(clean_text.split()) if clean_text else 0
    if word_count < 100:
        quality_flags.append("low_word_count")
    if language not in {"en", "es"}:
        quality_flags.append(f"language_{language}")

    return ParsedDocument(
        title=title,
        speaker=speaker,
        speaker_role=speaker_role,
        date=date,
        document_type=document_type,
        attribution_type=attribution_type,
        clean_text=clean_text,
        word_count=word_count,
        language=language,
        quality_flags=quality_flags,
    )


def run_parse(paths: ProjectPaths, *, limit: int | None = None) -> dict[str, int]:
    """Parse every fetched document that has not been parsed yet."""
    registry = CorpusRegistry(paths.registry)
    docs = [doc for doc in registry.all() if doc["status"] == "fetched"]
    if limit:
        docs = docs[:limit]
    logger.info("Documentos pendientes de parse: {n}", n=len(docs))
    counts = {"parsed": 0, "failed": 0}

    for index, doc in enumerate(docs, start=1):
        raw_path = Path(doc["raw_path"] or "")
        try:
            if not raw_path.exists():
                raise FileNotFoundError(f"raw file missing: {raw_path}")
            if raw_path.suffix.lower() == ".pdf":
                raise ValueError("pdf parsing not enabled in corpus v2")
            html = raw_path.read_text(encoding="utf-8", errors="replace")
            parsed = parse_html(html, doc["section"] or "", doc.get("date_guess"))
            if not parsed.clean_text:
                raise ValueError("empty clean text")
            clean_path = paths.interim / f"{doc['document_id']}.txt"
            clean_path.write_text(parsed.clean_text, encoding="utf-8")
            registry.mark_parsed(
                doc["document_id"],
                title=parsed.title,
                speaker=parsed.speaker,
                speaker_role=parsed.speaker_role,
                date=parsed.date,
                document_type=parsed.document_type,
                attribution_type=parsed.attribution_type,
                clean_path=str(clean_path),
                clean_hash=sha256_text(parsed.clean_text),
                word_count=parsed.word_count,
                language=parsed.language,
                quality_flags=parsed.quality_flags,
            )
            counts["parsed"] += 1
        except Exception as exc:  # noqa: BLE001
            registry.mark_parse_error(doc["document_id"], str(exc))
            counts["failed"] += 1
            logger.warning("Parse fallido: {url} ({error})", url=doc["url"], error=exc)

        if index % 100 == 0 or index == len(docs):
            logger.info("Parse {i}/{n} | ok={ok} fail={fail}", i=index, n=len(docs), ok=counts["parsed"], fail=counts["failed"])

    logger.info("Parse completado: {counts}", counts=counts)
    return counts
