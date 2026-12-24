"""Cross-outlet story clustering for scheduled Pantau sources (title/excerpt identity)."""

from __future__ import annotations

import hashlib
import re
from urllib.parse import urlsplit

_NON_WORD = re.compile(r"[^\w\s]+", re.UNICODE)
_WS = re.compile(r"\s+")


def normalize_story_text(text: str) -> str:
    return _WS.sub(" ", _NON_WORD.sub(" ", text.casefold())).strip()


def story_cluster_key(*, title: str | None, url: str | None, excerpt: str) -> str | None:
    basis = (title or "").strip() or (excerpt or "").strip()
    if not basis:
        return None
    normalized = normalize_story_text(basis)
    if len(normalized) < 8:
        return None
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:32]