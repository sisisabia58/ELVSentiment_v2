from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Mapping

from sentiment_monitor.scheduled_sources import (
    SCRAPEATLAS_SCHEDULED_SOURCES,
    serper_api_key_configured,
)


def _read_json(path: Path) -> dict[str, object]:
    with path.open("r", encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict):
        raise ValueError(f"{path} must contain a JSON object")
    return data


def gate(root: Path) -> int:
    policy = _read_json(root / "config" / "credential-policy.json")
    if policy.get("approved") is not True or policy.get("mode") != "shared_operator":
        return 2
    return 0


def sources_allowed(root: Path, env: Mapping[str, str]) -> set[str]:
    if gate(root) != 0:
        return set()

    allowed: set[str] = set()
    if str(env.get("SCRAPEATLAS_API_KEY") or "").strip():
        allowed.update(SCRAPEATLAS_SCHEDULED_SOURCES)
    if serper_api_key_configured(env):
        allowed.add("google_news")
    return allowed


def main() -> int:
    from sentiment_monitor.paths import repo_root

    root = repo_root()
    allowed = sorted(sources_allowed(root, os.environ))
    print(json.dumps({"allowed_sources": allowed}))
    return gate(root)


if __name__ == "__main__":
    raise SystemExit(main())

