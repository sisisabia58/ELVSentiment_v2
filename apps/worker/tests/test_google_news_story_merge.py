from sentiment_monitor.pg_store import PostgresStore


class _StoryTx:
    def __init__(self):
        self.calls = []
        self.outlet_count = 1

    def execute(self, sql, params=None):
        self.calls.append((sql, params))
        lowered = " ".join(sql.lower().split())
        if lowered.startswith("update mentions") and "story_outlet_count" in lowered:
            self.outlet_count += 1
            return [{"id": "canonical-mention"}]
        if lowered.startswith("insert into mentions"):
            return []
        if "set_config" in lowered or lowered.startswith("begin") or lowered == "commit":
            return None
        return None

    def commit(self):
        return None

    def rollback(self):
        return None


def test_scheduled_source_second_outlet_merges_instead_of_inserting():
    tx = _StoryTx()
    mention = {
        "external_id": "outlet-2",
        "excerpt": "Cuplikan berita.",
        "url": "https://detik.com/2",
        "author": "redaksi",
        "posted_at": "2026-11-01T00:00:00Z",
        "variant": "indomie",
        "intent": "phrase",
        "title": "Indomie Menang Penghargaan Global",
        "source_provider": "scrapeatlas",
        "route_ids": ["scrapeatlas.google_news.search"],
    }
    saved = PostgresStore(tx).write_mentions_and_cursor(
        customer_id="customer-a",
        project_id="project-1",
        query_key="q",
        source="google_news",
        mentions=[mention],
        next_cursor=None,
    )
    assert saved == 0
    assert tx.outlet_count == 2
    assert any("story_outlet_count" in sql for sql, _params in tx.calls)


def test_youtube_second_outlet_merges_instead_of_inserting():
    tx = _StoryTx()
    mention = {
        "external_id": "yt-2",
        "excerpt": "Cuplikan video berita.",
        "url": "https://youtube.com/watch?v=2",
        "author": "channel",
        "posted_at": "2026-11-01T00:00:00Z",
        "variant": "indomie",
        "intent": "phrase",
        "title": "Indomie Menang Penghargaan Global",
        "source_provider": "scrapeatlas",
        "route_ids": ["scrapeatlas.youtube.search"],
    }
    saved = PostgresStore(tx).write_mentions_and_cursor(
        customer_id="customer-a",
        project_id="project-1",
        query_key="q",
        source="youtube",
        mentions=[mention],
        next_cursor=None,
    )
    assert saved == 0
    assert tx.outlet_count == 2