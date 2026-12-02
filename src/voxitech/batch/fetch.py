"""Fetch raw documents for corpus v2 with resumable state."""

from __future__ import annotations

import json
import time
from pathlib import Path

from voxitech.batch.paths import ProjectPaths
from voxitech.batch.registry import CorpusRegistry
from voxitech.extraction.fetcher import Fetcher
from voxitech.utils.hashing import sha256_bytes
from voxitech.utils.logging import get_logger

logger = get_logger()


def _extension(content_type: str | None, url: str) -> str:
    if content_type and "application/pdf" in content_type.lower():
        return ".pdf"
    if url.lower().endswith(".pdf"):
        return ".pdf"
    return ".html"


def run_fetch(
    paths: ProjectPaths,
    *,
    limit: int | None = None,
    rate_limit_rps: float = 1.0,
    retry_failed: bool = False,
) -> dict[str, int]:
    """Fetch pending documents and persist raw bytes plus a metadata sidecar."""
    registry = CorpusRegistry(paths.registry)
    statuses = ("discovered", "failed") if retry_failed else ("discovered",)
    pending = registry.pending(limit=limit, statuses=statuses)
    logger.info("Documentos pendientes de fetch: {n}", n=len(pending))

    fetcher = Fetcher(rate_limit_rps=rate_limit_rps, respect_robots_txt=True)
    counts = {"fetched": 0, "failed": 0, "skipped": 0}
    started = time.monotonic()

    for index, doc in enumerate(pending, start=1):
        url = doc["url"]
        result = fetcher.fetch(url)
        if result.error or result.status_code != 200 or not result.content:
            registry.mark_failed(doc["document_id"], result.error or f"HTTP {result.status_code}")
            counts["failed"] += 1
            logger.warning("Fetch fallido ({i}/{n}): {url}", i=index, n=len(pending), url=url)
            continue

        ext = _extension(result.content_type, url)
        source_dir = paths.raw / (doc["section"] or "unknown")
        source_dir.mkdir(parents=True, exist_ok=True)
        raw_path = source_dir / f"{doc['document_id']}{ext}"
        raw_path.write_bytes(result.content)
        raw_hash = sha256_bytes(result.content)

        sidecar = {
            "document_id": doc["document_id"],
            "url": url,
            "final_url": result.final_url,
            "status_code": result.status_code,
            "content_type": result.content_type,
            "encoding": result.encoding,
            "fetched_at": result.fetched_at,
            "raw_file": raw_path.name,
            "raw_hash": raw_hash,
            "http_headers": result.headers,
        }
        (source_dir / f"{doc['document_id']}.json").write_text(
            json.dumps(sidecar, indent=2, ensure_ascii=False), encoding="utf-8"
        )

        registry.mark_fetched(
            doc["document_id"],
            http_status=result.status_code,
            content_type=result.content_type,
            raw_path=str(raw_path),
            raw_hash=raw_hash,
        )
        counts["fetched"] += 1

        if index % 25 == 0 or index == len(pending):
            elapsed = time.monotonic() - started
            rate = index / elapsed if elapsed > 0 else 0
            logger.info(
                "Fetch {i}/{n} | ok={ok} fail={fail} | {rate:.2f} docs/s",
                i=index,
                n=len(pending),
                ok=counts["fetched"],
                fail=counts["failed"],
                rate=rate,
            )

    logger.info("Fetch completado: {counts}", counts=counts)
    return counts
