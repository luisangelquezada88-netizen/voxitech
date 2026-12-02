"""CLI for the additive corpus-v2 batch pipeline."""

from __future__ import annotations

import json

import typer

from voxitech.batch.discovery import DiscoveryConfig, discover, write_discovery
from voxitech.batch.fetch import run_fetch
from voxitech.batch.parse import run_parse
from voxitech.batch.build import build_tables
from voxitech.batch.export import export_site
from voxitech.batch.paths import DEFAULT_PROJECT_ID, project_paths
from voxitech.batch.registry import CorpusRegistry
from voxitech.utils.logging import configure_logging, get_logger

logger = get_logger()

app = typer.Typer(help="Corpus v2: discovery, fetch y parse (aditivo, no toca la Fase 1)")


@app.command("discover")
def discover_command(
    project: str = typer.Option(DEFAULT_PROJECT_ID, "--project"),
    since: str = typer.Option("2025-01-20", "--since"),
    until: str = typer.Option("2026-11-30", "--until"),
) -> None:
    """Discover document URLs from the White House sitemaps."""
    configure_logging(level="INFO")
    paths = project_paths(project)
    frame = discover(DiscoveryConfig(since=since, until=until))
    outputs = write_discovery(frame, paths)
    registry = CorpusRegistry(paths.registry)
    inserted = registry.upsert_discovered(frame)
    logger.info("Discovery: {n} URLs; registradas: {inserted}", n=len(frame), inserted=inserted)
    logger.info("Artefactos: {outputs}", outputs=outputs)
    logger.info("Stats: {stats}", stats=registry.stats())


@app.command("fetch")
def fetch_command(
    project: str = typer.Option(DEFAULT_PROJECT_ID, "--project"),
    limit: int | None = typer.Option(None, "--limit"),
    rps: float = typer.Option(1.0, "--rps"),
    retry_failed: bool = typer.Option(False, "--retry-failed"),
) -> None:
    """Fetch pending raw documents."""
    configure_logging(level="INFO")
    counts = run_fetch(
        project_paths(project), limit=limit, rate_limit_rps=rps, retry_failed=retry_failed
    )
    logger.info("Resultado fetch: {counts}", counts=counts)


@app.command("parse")
def parse_command(
    project: str = typer.Option(DEFAULT_PROJECT_ID, "--project"),
    limit: int | None = typer.Option(None, "--limit"),
) -> None:
    """Parse fetched HTML into clean text and metadata."""
    configure_logging(level="INFO")
    counts = run_parse(project_paths(project), limit=limit)
    logger.info("Resultado parse: {counts}", counts=counts)


@app.command("status")
def status_command(project: str = typer.Option(DEFAULT_PROJECT_ID, "--project")) -> None:
    """Print registry status."""
    registry = CorpusRegistry(project_paths(project).registry)
    typer.echo(registry.stats())


@app.command("build")
def build_command(project: str = typer.Option(DEFAULT_PROJECT_ID, "--project")) -> None:
    """Build analytical Parquet tables from parsed documents."""
    configure_logging(level="INFO")
    summary = build_tables(project_paths(project))
    typer.echo(json.dumps(summary, indent=2, ensure_ascii=False))


@app.command("export")
def export_command(
    project: str = typer.Option(DEFAULT_PROJECT_ID, "--project"),
    out: str = typer.Option("web/public/data", "--out"),
) -> None:
    """Export static JSON for the dashboard."""
    configure_logging(level="INFO")
    written = export_site(project_paths(project), out)
    typer.echo(json.dumps({name: str(path) for name, path in written.items()}, indent=2))


if __name__ == "__main__":
    app()
