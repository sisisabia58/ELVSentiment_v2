"""Scheduled Pantau source ids and ScrapeAtlas collectibility (Phase 4)."""

from __future__ import annotations

SCHEDULED_SOURCE_IDS: tuple[str, ...] = (
    "x",
    "threads",
    "instagram",
    "tiktok",
    "youtube",
    "google_news",
)

# Google News has no ScrapeAtlas route as of Dec 2026; see internal/phase-4-google-news.md.
SCRAPEATLAS_SCHEDULED_SOURCES: frozenset[str] = frozenset(
    {"x", "threads", "instagram", "tiktok", "youtube"},
)

# Cross-outlet story dedup on ingest (Phase 4); includes google_news when collectible.
STORY_CLUSTER_SOURCES: frozenset[str] = frozenset(SCHEDULED_SOURCE_IDS)