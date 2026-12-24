"""Scheduled Google News collection via Serper (https://serper.dev/)."""

from __future__ import annotations

import hashlib
import json
import re
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Mapping

from sentiment_monitor.intent import Keyword
from sentiment_monitor.sources.normalization import CollectionProviderError

SERPER_NEWS_URL = "https://google.serper.dev/news"
SERPER_GOOGLE_NEWS_ROUTE = "serper.google_news.search"

_RELATIVE_DATE = re.compile(
    r"^(?:(?P<count>\d+)|(?P<a_an>a|an))\s+"
    r"(?P<unit>second|minute|hour|day|week|month|year)s?\s+ago$",
    re.IGNORECASE,
)

_ABSOLUTE_FORMATS = (
    "%b %d, %Y",
    "%B %d, %Y",
    "%d %b %Y",
    "%d %B %Y",
    "%Y-%m-%d",
)


def _iso_utc_z(moment: datetime) -> str:
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    else:
        moment = moment.astimezone(timezone.utc)
    return moment.replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_serper_news_date(raw: object, *, reference: datetime) -> str | None:
    """Best-effort Serper `date` field → UTC ISO timestamp, or None if unknown."""
    if not isinstance(raw, str):
        return None
    text = " ".join(raw.strip().split())
    if not text:
        return None
    ref = reference if reference.tzinfo is not None else reference.replace(tzinfo=timezone.utc)
    match = _RELATIVE_DATE.match(text)
    if match:
        count = match.group("count")
        amount = 1 if count is None else int(count)
        unit = match.group("unit").lower()
        if unit == "second":
            delta = timedelta(seconds=amount)
        elif unit == "minute":
            delta = timedelta(minutes=amount)
        elif unit == "hour":
            delta = timedelta(hours=amount)
        elif unit == "day":
            delta = timedelta(days=amount)
        elif unit == "week":
            delta = timedelta(weeks=amount)
        elif unit == "month":
            delta = timedelta(days=30 * amount)
        elif unit == "year":
            delta = timedelta(days=365 * amount)
        else:
            return None
        return _iso_utc_z(ref - delta)
    for pattern in _ABSOLUTE_FORMATS:
        try:
            parsed = datetime.strptime(text, pattern)
        except ValueError:
            continue
        return _iso_utc_z(parsed.replace(tzinfo=timezone.utc, hour=12, minute=0, second=0))
    return None


def _external_id(link: str) -> str:
    digest = hashlib.sha256(link.encode("utf-8")).hexdigest()[:32]
    return f"serper-{digest}"


def _post_json(
    url: str,
    body: Mapping[str, Any],
    api_key: str,
    *,
    opener: Callable[..., Any],
    timeout: float = 30.0,
) -> tuple[dict[str, Any], int]:
    payload = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={
            "X-API-KEY": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with opener(request, timeout=timeout) as response:
            status = getattr(response, "status", None) or response.getcode()
            raw = response.read()
    except urllib.error.HTTPError as error:
        status = error.code
        try:
            raw = error.read()
        except Exception:
            raw = b""
        raise CollectionProviderError(
            f"http_{status}",
            http_status=status,
            credits_charged=None,
            route_events=[{
                "route": SERPER_GOOGLE_NEWS_ROUTE,
                "outcome": "failed",
                "http_status": status,
                "credits_charged": None,
                "detail": f"http_{status}",
                "body_length": len(raw),
            }],
        ) from None
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise CollectionProviderError(
            "transport_error",
            route_events=[{
                "route": SERPER_GOOGLE_NEWS_ROUTE,
                "outcome": "failed",
                "http_status": None,
                "credits_charged": None,
                "detail": "transport_error",
                "body_length": None,
            }],
        ) from error
    try:
        parsed = json.loads(raw.decode("utf-8"))
    except json.JSONDecodeError as error:
        raise CollectionProviderError(
            "malformed_json",
            http_status=status if isinstance(status, int) else None,
            route_events=[{
                "route": SERPER_GOOGLE_NEWS_ROUTE,
                "outcome": "failed",
                "http_status": status if isinstance(status, int) else None,
                "credits_charged": None,
                "detail": "malformed_json",
                "body_length": len(raw),
            }],
        ) from error
    if not isinstance(parsed, dict):
        raise CollectionProviderError("malformed_envelope")
    return parsed, int(status) if isinstance(status, int) else 200


def fetch_serper_google_news(
    variant: Keyword | str,
    *,
    api_key: str,
    opener: Callable[..., Any],
    gl: str = "id",
    hl: str = "id",
    num: int = 10,
    tbs: str = "qdr:w",
    collected_at: datetime | None = None,
) -> dict[str, Any]:
    key = str(variant).strip()
    if not key:
        raise CollectionProviderError("missing_query")
    api_key = api_key.strip()
    if not api_key:
        raise CollectionProviderError("missing_api_key")

    body = {"q": key, "gl": gl, "hl": hl, "num": num, "tbs": tbs}
    envelope, http_status = _post_json(SERPER_NEWS_URL, body, api_key, opener=opener)
    items = envelope.get("news")
    if items is None:
        raise CollectionProviderError(
            "missing_posts",
            http_status=http_status,
            route_events=[{
                "route": SERPER_GOOGLE_NEWS_ROUTE,
                "outcome": "failed",
                "http_status": http_status,
                "credits_charged": envelope.get("credits") if isinstance(envelope.get("credits"), int) else 1,
                "detail": "missing_posts",
                "body_length": None,
            }],
        )
    if not isinstance(items, list):
        raise CollectionProviderError("malformed_posts", http_status=http_status)

    credits_raw = envelope.get("credits")
    credits = credits_raw if isinstance(credits_raw, int) else 1
    reference = collected_at or datetime.now(timezone.utc)

    mentions: list[dict[str, Any]] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        link = item.get("link")
        title = item.get("title")
        if not isinstance(link, str) or not link.strip():
            continue
        snippet = item.get("snippet")
        excerpt = snippet if isinstance(snippet, str) and snippet.strip() else (title if isinstance(title, str) else "")
        if not excerpt:
            continue
        author = item.get("source")
        posted_at = parse_serper_news_date(item.get("date"), reference=reference)
        mentions.append({
            "external_id": _external_id(link.strip()),
            "excerpt": excerpt.strip(),
            "url": link.strip(),
            "author": author.strip() if isinstance(author, str) and author.strip() else None,
            "posted_at": posted_at,
            "variant": variant,
            "intent": getattr(variant, "intent", "phrase"),
            "title": title.strip() if isinstance(title, str) and title.strip() else None,
            "route_ids": [SERPER_GOOGLE_NEWS_ROUTE],
        })

    outcome = "success" if mentions else "empty_or_success"
    return {
        "mentions": mentions,
        "next_cursor": None,
        "credits_charged": credits,
        "http_status": http_status,
        "counts": {
            "returned": len(items),
            "parsed": len(mentions),
            "deduplicated": 0,
        },
        "route_events": [{
            "route": SERPER_GOOGLE_NEWS_ROUTE,
            "outcome": outcome,
            "http_status": http_status,
            "credits_charged": credits,
            "detail": "ok",
            "body_length": None,
        }],
    }