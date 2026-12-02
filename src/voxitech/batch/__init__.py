"""Batch pipeline for the expanded corpus (corpus v2).

This package is additive: it does not modify the Phase 1 pipeline or the
original `data/processed` artefacts. All outputs go to
`data/projects/<project_id>/`.
"""

from __future__ import annotations

__all__ = ["paths", "discovery", "registry", "fetch", "parse", "build", "export"]
