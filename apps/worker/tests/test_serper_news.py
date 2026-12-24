import json
from io import BytesIO
from pathlib import Path

import pytest

from sentiment_monitor.intent import Keyword
from datetime import datetime, timezone

from sentiment_monitor.providers.serper_news import (
    SERPER_GOOGLE_NEWS_ROUTE,
    fetch_serper_google_news,
    parse_serper_news_date,
)
from sentiment_monitor.sources.normalization import CollectionProviderError


FIXTURE = Path(__file__).parent / "fixtures" / "serper" / "news_sample.json"


class _Response:
    def __init__(self, body: bytes, status: int = 200):
        self._body = body
        self.status = status

    def read(self) -> bytes:
        return self._body

    def getcode(self) -> int:
        return self.status

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None


def test_fetch_serper_google_news_maps_fixture_posts():
    body = FIXTURE.read_bytes()
    captured: dict = {}

    def opener(request, timeout=None):
        captured["url"] = request.full_url
        captured["headers"] = dict(request.header_items())
        captured["payload"] = json.loads(request.data.decode("utf-8"))
        return _Response(body)

    variant = Keyword("indomie", "phrase")
    collected_at = datetime(2026, 11, 9, 12, 0, 0, tzinfo=timezone.utc)
    result = fetch_serper_google_news(
        variant,
        api_key="serper-test-key",
        opener=opener,
        gl="id",
        hl="id",
        collected_at=collected_at,
    )

    assert captured["url"] == "https://google.serper.dev/news"
    assert captured["headers"]["X-api-key"] == "serper-test-key"
    assert captured["payload"]["q"] == "indomie"
    assert result["http_status"] == 200
    assert result["credits_charged"] == 1
    assert len(result["mentions"]) == 1
    mention = result["mentions"][0]
    assert mention["title"] == "Indomie Menang Penghargaan Global"
    assert mention["url"] == "https://news.example.com/indomie-penghargaan"
    assert mention["author"] == "Contoh Media"
    assert mention["posted_at"] == "2026-11-07T12:00:00Z"
    assert mention["route_ids"] == [SERPER_GOOGLE_NEWS_ROUTE]
    assert mention["variant"] is variant
    assert result["route_events"][0]["route"] == SERPER_GOOGLE_NEWS_ROUTE


def test_parse_serper_news_date_handles_relative_and_absolute_values():
    ref = datetime(2026, 11, 9, 12, 0, 0, tzinfo=timezone.utc)
    assert parse_serper_news_date("2 days ago", reference=ref) == "2026-11-07T12:00:00Z"
    assert parse_serper_news_date("2 weeks ago", reference=ref) == "2026-10-26T12:00:00Z"
    assert parse_serper_news_date("8 hours ago", reference=ref) == "2026-11-09T04:00:00Z"
    assert parse_serper_news_date("an hour ago", reference=ref) == "2026-11-09T11:00:00Z"
    assert parse_serper_news_date("Mar 10, 2022", reference=ref) == "2022-03-10T12:00:00Z"
    assert parse_serper_news_date("not a real date", reference=ref) is None
    assert parse_serper_news_date(None, reference=ref) is None


def test_fetch_serper_google_news_surfaces_http_errors():
    import urllib.error

    def opener(_request, timeout=None):
        raise urllib.error.HTTPError(
            url="https://google.serper.dev/news",
            code=401,
            msg="Unauthorized",
            hdrs=None,
            fp=BytesIO(b'{"message":"Unauthorized"}'),
        )

    with pytest.raises(CollectionProviderError) as error:
        fetch_serper_google_news("indomie", api_key="bad", opener=opener)
    assert error.value.code == "http_401"