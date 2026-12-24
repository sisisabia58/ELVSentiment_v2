"""Scheduled Pantau source ids and collectibility (ScrapeAtlas + Serper Google News)."""

from __future__ import annotations

from typing import Mapping

SCHEDULED_SOURCE_IDS: tuple[str, ...] = (
    "x",
    "threads",
    "instagram",
    "tiktok",
    "youtube",
    "google_news",
)

SCRAPEATLAS_SCHEDULED_SOURCES: frozenset[str] = frozenset(
    {"x", "threads", "instagram", "tiktok", "youtube"},
)

# Cross-outlet story dedup on ingest (Phase 4); includes google_news when collectible.
STORY_CLUSTER_SOURCES: frozenset[str] = frozenset(SCHEDULED_SOURCE_IDS)


def serper_api_key_configured(env: Mapping[str, str]) -> bool:
    return bool(str(env.get("SERPER_API_KEY") or "").strip())


def scheduled_source_collectible(
    source: str,
    settings: Mapping[str, object],
    env: Mapping[str, str],
) -> bool:
    if source == "google_news":
        return serper_api_key_configured(env)
    setting = settings.get(source)
    provider = getattr(setting, "provider", None)
    return provider is not None and provider != "off"