"""Filesystem layout for the batch corpus."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

DEFAULT_PROJECT_ID = "trump_gender_2025_2026_v2"
DEFAULT_PROJECTS_ROOT = Path("data/projects")


@dataclass(frozen=True)
class ProjectPaths:
    """Resolved paths for one corpus project."""

    root: Path

    @property
    def raw(self) -> Path:
        return self.root / "raw"

    @property
    def interim(self) -> Path:
        return self.root / "interim"

    @property
    def processed(self) -> Path:
        return self.root / "processed"

    @property
    def discovery(self) -> Path:
        return self.root / "discovery"

    @property
    def registry(self) -> Path:
        return self.root / "registry.sqlite"

    @property
    def manifest(self) -> Path:
        return self.root / "manifest.json"

    def ensure(self) -> "ProjectPaths":
        for path in (self.root, self.raw, self.interim, self.processed, self.discovery):
            path.mkdir(parents=True, exist_ok=True)
        return self


def project_paths(
    project_id: str = DEFAULT_PROJECT_ID,
    projects_root: str | Path = DEFAULT_PROJECTS_ROOT,
) -> ProjectPaths:
    """Return (and create) the directory layout for a project."""
    return ProjectPaths(Path(projects_root) / project_id).ensure()
