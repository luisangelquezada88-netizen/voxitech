"""SQLite registry for corpus v2."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

import pandas as pd


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class CorpusRegistry:
    """Tracks discovery, fetch and parse state for every document."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS documents (
                    document_id TEXT PRIMARY KEY,
                    url TEXT UNIQUE NOT NULL,
                    section TEXT,
                    document_type TEXT,
                    stratum TEXT,
                    attribution_type TEXT,
                    title TEXT,
                    speaker TEXT,
                    speaker_role TEXT,
                    date TEXT,
                    status TEXT NOT NULL DEFAULT 'discovered',
                    http_status INTEGER,
                    content_type TEXT,
                    raw_path TEXT,
                    raw_hash TEXT,
                    clean_path TEXT,
                    clean_hash TEXT,
                    word_count INTEGER,
                    language TEXT,
                    quality_flags TEXT,
                    error TEXT,
                    date_guess TEXT,
                    lastmod TEXT,
                    discovered_at TEXT,
                    fetched_at TEXT,
                    parsed_at TEXT
                )
                """
            )
            conn.execute("CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status)")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_documents_date ON documents(date)")
            conn.commit()

    def upsert_discovered(self, frame: pd.DataFrame) -> int:
        """Insert discovery rows, preserving existing fetch/parse state."""
        if frame.empty:
            return 0
        columns = [
            "document_id",
            "url",
            "section",
            "document_type",
            "stratum",
            "attribution_type",
            "title_guess",
            "date_guess",
            "lastmod",
        ]
        rows = []
        for record in frame[columns].to_dict(orient="records"):
            rows.append(
                (
                    record["document_id"],
                    record["url"],
                    record["section"],
                    record["document_type"],
                    record["stratum"],
                    record["attribution_type"],
                    record.get("title_guess"),
                    record.get("date_guess"),
                    record.get("lastmod"),
                    _now(),
                )
            )
        with self._connect() as conn:
            conn.executemany(
                """
                INSERT INTO documents (
                    document_id, url, section, document_type, stratum,
                    attribution_type, title, date_guess, lastmod, discovered_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(url) DO UPDATE SET
                    section=excluded.section,
                    document_type=excluded.document_type,
                    stratum=excluded.stratum,
                    attribution_type=excluded.attribution_type,
                    date_guess=COALESCE(excluded.date_guess, documents.date_guess),
                    lastmod=COALESCE(excluded.lastmod, documents.lastmod)
                """,
                rows,
            )
            conn.commit()
        return len(rows)

    def pending(self, limit: int | None = None, statuses: Iterable[str] = ("discovered", "failed")) -> list[dict[str, Any]]:
        placeholders = ",".join("?" for _ in statuses)
        sql = f"SELECT * FROM documents WHERE status IN ({placeholders}) ORDER BY date_guess, url"
        params: list[Any] = list(statuses)
        if limit:
            sql += " LIMIT ?"
            params.append(limit)
        with self._connect() as conn:
            return [dict(row) for row in conn.execute(sql, params).fetchall()]

    def mark_fetched(
        self,
        document_id: str,
        *,
        http_status: int,
        content_type: str | None,
        raw_path: str,
        raw_hash: str,
    ) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE documents SET
                    status='fetched', http_status=?, content_type=?,
                    raw_path=?, raw_hash=?, fetched_at=?, error=NULL
                WHERE document_id=?
                """,
                (http_status, content_type, raw_path, raw_hash, _now(), document_id),
            )
            conn.commit()

    def mark_parsed(
        self,
        document_id: str,
        *,
        title: str,
        speaker: str,
        speaker_role: str,
        date: str,
        document_type: str,
        attribution_type: str,
        clean_path: str,
        clean_hash: str,
        word_count: int,
        language: str,
        quality_flags: list[str],
    ) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE documents SET
                    status='parsed', title=?, speaker=?, speaker_role=?, date=?,
                    document_type=?, attribution_type=?, clean_path=?, clean_hash=?,
                    word_count=?, language=?, quality_flags=?, parsed_at=?, error=NULL
                WHERE document_id=?
                """,
                (
                    title,
                    speaker,
                    speaker_role,
                    date,
                    document_type,
                    attribution_type,
                    clean_path,
                    clean_hash,
                    word_count,
                    language,
                    json.dumps(quality_flags, ensure_ascii=False),
                    _now(),
                    document_id,
                ),
            )
            conn.commit()

    def mark_failed(self, document_id: str, error: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "UPDATE documents SET status='failed', error=?, fetched_at=? WHERE document_id=?",
                (error[:2000], _now(), document_id),
            )
            conn.commit()

    def mark_parse_error(self, document_id: str, error: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "UPDATE documents SET status='parse_failed', error=? WHERE document_id=?",
                (error[:2000], document_id),
            )
            conn.commit()

    def all(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            return [dict(row) for row in conn.execute("SELECT * FROM documents").fetchall()]

    def stats(self) -> dict[str, Any]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT status, COUNT(*) AS n FROM documents GROUP BY status"
            ).fetchall()
            total = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
            words = conn.execute(
                "SELECT COALESCE(SUM(word_count), 0) FROM documents WHERE status='parsed'"
            ).fetchone()[0]
        return {
            "total": total,
            "by_status": {row["status"]: row["n"] for row in rows},
            "parsed_words": words,
        }
