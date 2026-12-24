import json
from io import BytesIO
from pathlib import Path

import pytest

from sentiment_monitor.intent import Keyword
from sentiment_monitor.providers.serper_news import (
    SERPER_GOOGLE_NEWS_ROUTE,
    fetch_serper_google_news,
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
    result = fetch_serper_google_news(
        variant,
        api_key="serper-test-key",
        opener=opener,
        gl="id",
        hl="id",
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
    assert mention["posted_at"] is None
    assert mention["route_ids"] == [SERPER_GOOGLE_NEWS_ROUTE]
    assert mention["variant"] is variant
    assert result["route_events"][0]["route"] == SERPER_GOOGLE_NEWS_ROUTE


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