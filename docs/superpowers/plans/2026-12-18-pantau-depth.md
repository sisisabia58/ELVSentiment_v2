# Pantau Depth (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the Pantau depth gaps so a scheduled ScrapeAtlas mention keeps `source_provider=scrapeatlas`, the 7-day included-bucket count matches on Ringkasan and Sebutan, Tinjau restores scroll, and Cari More admits a platform only when that platform is named.

**Architecture:** Keep the existing worker scheduler, Jev scoring loop, OpenCode triage poll, and Cari review actions. Add a nullable provenance column on `mentions`, make `scheduled_fetch` the only writer of `scrapeatlas` for new scheduled rows, and share one included-bucket counter between `buildDashboard` and the Sebutan screen. Leave every production flag at its current default.

**Tech Stack:** Python 3.12 worker (`pytest`), Next.js web (`vitest`), PostgreSQL 16 migrations under `apps/web/src/db/sql/`, ScrapeAtlas adapters in `apps/worker/sentiment_monitor/providers/`.

## Global Constraints

Every task includes this section.

- ScrapeAtlas only. Scheduled sources stay `x`, `threads`, `instagram`, `tiktok` (`ALL_SOURCES` in `apps/worker/sentiment_monitor/scheduler.py`).
- Gemini is for narrative in a later phase, not this phase. Do not call `gemini.py` or change `CARI_AI_PROVIDER`.
- Do not enable `CARI_SEKARANG_ENABLED`.
- Do not set `CARI_AI_PROVIDER`.
- Do not set `CARI_PROVIDER_MODE=fixture`. `scheduled_fetch` already passes `CARI_PROVIDER_MODE: "live"` into `fetch_platform`. Keep that.
- Keep monitor-only. No posting, replies, or alerts.
- Do not start lenses, PDF, crisis, competitor comparison, Google News, or a UI rebuild. Do not implement the Cari motion refresh or the shell mobile/a11y rebuild from the Phase 1 roadmap row.
- Do not touch Railway, deploy, or set any production flags. No production side effects.
- `PANTAU_FILTER_TRIAGE_ENABLED` stays off by default. A test may pass `{"PANTAU_FILTER_TRIAGE_ENABLED": "1"}` in process. Do not change `pantau_triage_enabled` or `pantauFilterTriageEnabled`.
- `CARI_MORE_ENABLED` stays off by default.
- Pilot triage sources stay `threads`, `instagram`, `tiktok` (`PANTAU_TRIAGE_SOURCES` in `apps/web/src/monitor/search/feature.ts`, and the same list in `_enqueue` in `apps/worker/sentiment_monitor/mention_triage.py`). Do not add X to that enqueue.
- Import cap stays 20 (`MAX_SEED_POSTS` in `apps/web/src/monitor/search/seed-project.ts`). OpenCode admissions cap stays 20 (`DAILY_ADMISSIONS` in `apps/worker/sentiment_monitor/mention_triage.py`).
- Do not change `isCounted` in `apps/web/src/monitor/dashboard.ts`. Mixed sentiment stays out of the score denominator.
- Next migration is `024`. `applyMigration` in `apps/web/src/db/migrate.ts` reads every `apps/web/src/db/sql/*.sql` file in name order. Do not edit `migrate.ts`.
- Each task is independently testable. Do not combine these commits.
- Base branch is `customer-voice-launch`.

Phase 1 acceptance criteria this plan is responsible for:

1. **Import:** Finished Cari search → Pantau sebagai proyek with import → ≤20 posts in `mentions` → triage classifies → user sees Perlu perhatian/Belum yakin from triage or Jev.
2. **Tinjau:** From Cari, user routes one eligible post → appears in project queue → undo restores prior state → scroll position preserved.
3. **Scheduled SA:** New mention from Threads/TikTok/IG/X with `source_provider=scrapeatlas` in provenance; `scheduled_provider_calls` records credits.
4. **End-to-end monitor:** 7-day window dashboard matches sebutan list counts for included bucket.

## Already implemented — do not rebuild

These paths already meet the import, cap, triage, queue, and undo parts of criteria 1 and 2. A new test of them would pass on the first run. Leave the code alone.

| Behavior | Code | Test that already passes |
| --- | --- | --- |
| Import at most 20 posts | `seedProjectFromSearch` in `apps/web/src/monitor/search/seed-project.ts` | `apps/web/src/monitor/search/seed-project.test.ts` expects `{ added: 20, alreadyPresent: 0, skipped: 6 }` |
| Project opt-in, withdrawal, expiry | `monitorAsProjectForCustomer` / `saveProjectConfiguration` | same file, `"uses one server-issued project per confirmed attempt"` |
| Triage poll, 20 admissions / 24h, flag off makes zero model calls | `run_pantau_triage_poll` in `apps/worker/sentiment_monitor/mention_triage.py` | `apps/worker/tests/test_mention_triage.py` |
| Queue routing for triage and manual routes | `presentMention` in `apps/web/src/monitor/present.ts` | `apps/web/src/monitor/present.test.ts`, `apps/web/src/monitor/search/review-routing.test.ts` |
| Tinjau, Urungkan, focus return | `ResultReviewDialog` in `apps/web/src/components/monitor/cari/result-review-dialog.tsx` | `apps/web/src/components/monitor/cari/search-screen.test.tsx` (`"reviews a paged result..."`) and `result-review-dialog.test.tsx` |
| Scheduled fetch through ScrapeAtlas and credit rows | `scheduled_fetch`, `reserve_scheduled_call`, `finish_scheduled_call` in `apps/worker/sentiment_monitor/scheduler.py` | `apps/worker/tests/test_postgres16.py` credit assertions on `scheduled_provider_calls` |
| Four scheduled sources when `SCRAPEATLAS_API_KEY` is set | `sources_allowed` in `apps/worker/sentiment_monitor/collect_once.py` | existing gate tests |

`apps/worker/sentiment_monitor/collect.py` (`fetch_x_page`) is not imported by `scheduler.py`. Do not delete it in this phase. Do not wire it back into `serve`.

## File structure

- Create `apps/web/src/db/sql/024_mention_source_provider.sql` — nullable `mentions.source_provider`, only `scrapeatlas` or null. Historical and Cari-import rows stay null.
- Modify `apps/worker/sentiment_monitor/pg_store.py` — `write_mentions_and_cursor` writes that column. Any other value is stored as null.
- Modify `apps/worker/sentiment_monitor/scheduler.py` — `scheduled_fetch` copies `source_provider` and refuses a post that is not ScrapeAtlas.
- Create `apps/web/src/monitor/window-counts.ts` — `includedBucketMentions`. One filter for Ringkasan and Sebutan.
- Modify `apps/web/src/monitor/dashboard.ts` — `DashboardModel.includedBucket` comes from that function. `isCounted` stays as it is.
- Modify `apps/web/src/components/dashboard-screen.tsx` and `apps/web/src/components/monitor/mentions-view.tsx` — both show `{n} sebutan termasuk`.
- Create `apps/web/src/components/monitor/cari/review-scroll.ts` — `rememberScroll`.
- Modify `apps/web/src/components/monitor/cari/search-screen.tsx` — capture scroll when Tinjau opens and restore it when the dialog closes.
- Modify `apps/worker/sentiment_monitor/instant_search.py` — `cari_more_enabled(env, platform)` is false unless `CARI_MORE_PLATFORMS` names that platform.
- Modify `apps/web/src/monitor/search/feature.ts` — `cariMorePlatformEnabled` uses the same rule and still requires `cariMoreEnabled`.
- Modify `README.md` — one sentence that an unset allowlist admits no platform. Do not turn the flag on.
- Tests listed on each task. No new production module beyond the files above.

---

### Task 1: Persist ScrapeAtlas provenance on a new scheduled mention

**Files:**
- Create: `apps/web/src/db/sql/024_mention_source_provider.sql`
- Modify: `apps/worker/sentiment_monitor/pg_store.py` (`write_mentions_and_cursor`, the insert at the `insert into mentions` statement)
- Test: `apps/worker/tests/test_pg_store.py`

**Interfaces:**
- Consumes: mention dicts already passed to `PostgresStore.write_mentions_and_cursor` (`external_id`, `excerpt`, `url`, `author`, `posted_at`, `variant`, optional `title`, `hashtags`, `route_ids`).
- Produces: `source_provider` column on `mentions`. The insert parameter is `"scrapeatlas"` only when `mention["source_provider"] == "scrapeatlas"`. Every other value, including a missing key, `"official_x"`, and `"scrapecreators"`, is SQL `null`. On conflict, the existing row is left unchanged (`do nothing`).

- [ ] **Step 1: Write the failing test**

Append this test to `apps/worker/tests/test_pg_store.py`. `MENTION` and `Tx` are already defined in that file.

```python
def test_scheduled_provenance_is_scrapeatlas_or_absent():
    def inserted_provider(mention):
        tx = Tx()
        PostgresStore(tx).write_mentions_and_cursor(
            customer_id="customer-a",
            project_id="project-1",
            query_key="customer-a:project-1:geprek gembus",
            source="threads",
            mentions=[mention],
            next_cursor=None,
        )
        sql, params = next(
            (statement, values)
            for statement, values in tx.calls
            if "insert into mentions" in statement
        )
        assert "source_provider" in sql
        assert "official_x" not in sql
        assert "scrapecreators" not in sql
        return params[-1]

    scrapeatlas = {**MENTION, "source_provider": "scrapeatlas"}
    assert inserted_provider(scrapeatlas) == "scrapeatlas"
    assert inserted_provider({**MENTION, "source_provider": "official_x"}) is None
    assert inserted_provider({**MENTION, "source_provider": "scrapecreators"}) is None
    assert inserted_provider(MENTION) is None
```

Add a second test in the same file that the migration text exists. `Path` is not imported yet; add `from pathlib import Path` next to the other imports.

```python
def test_migration_024_mentions_source_provider_is_scrapeatlas_or_null():
    sql_path = Path(__file__).resolve().parents[2] / "web" / "src" / "db" / "sql" / "024_mention_source_provider.sql"
    sql = sql_path.read_text(encoding="utf-8")
    assert "add column source_provider text" in sql
    assert "source_provider is null or source_provider = 'scrapeatlas'" in sql
    assert "official_x" not in sql
    assert "scrapecreators" not in sql
```

`parents[2]` from `apps/worker/tests/` is `apps/`. That matches `SQL_DIR` in `apps/worker/tests/test_postgres16.py`.

- [ ] **Step 2: Run test to verify it fails**

Run from `apps/worker`:

```bash
python -m pytest tests/test_pg_store.py::test_scheduled_provenance_is_scrapeatlas_or_absent tests/test_pg_store.py::test_migration_024_mentions_source_provider_is_scrapeatlas_or_null -v
```

Expected: FAIL. The insert SQL has no `source_provider`, and `024_mention_source_provider.sql` does not exist (`FileNotFoundError`).

- [ ] **Step 3: Write minimal implementation**

Create `apps/web/src/db/sql/024_mention_source_provider.sql`:

```sql
alter table mentions
  add column source_provider text;

alter table mentions
  add constraint mentions_source_provider_check
  check (source_provider is null or source_provider = 'scrapeatlas');
```

In `apps/worker/sentiment_monitor/pg_store.py`, add this helper above `PostgresStore`:

```python
def scheduled_source_provider(value: object) -> str | None:
    return "scrapeatlas" if value == "scrapeatlas" else None
```

Change the insert inside `write_mentions_and_cursor` to:

```python
                    inserted = self._conn.execute(
                        """
                        insert into mentions (
                          id, customer_id, project_id, source, external_id, excerpt, url, author,
                          posted_at, collected_at, matched_variants, scoring_status,
                          pantau_title, pantau_hashtags, source_provider
                        ) values (
                          gen_random_uuid(), %s, %s, %s, %s, %s, %s, %s, %s, now(), %s, 'pending', %s, %s, %s
                        )
                        on conflict (customer_id, project_id, source, external_id) do nothing
                        returning id
                        """,
                        (
                            customer_id,
                            project_id,
                            source,
                            mention["external_id"],
                            mention["excerpt"],
                            mention["url"],
                            mention["author"],
                            mention["posted_at"],
                            [mention["variant"]],
                            mention.get("title"),
                            list(mention.get("hashtags") or ()),
                            scheduled_source_provider(mention.get("source_provider")),
                        ),
                    )
```

Do not backfill old rows. Do not set the column in `seedProjectFromSearch`. Cari import provenance stays on `instant_search_results.source_provider` and `mentions.pantau_origin_search_id`.

- [ ] **Step 4: Run test to verify it passes**

Run from `apps/worker`:

```bash
python -m pytest tests/test_pg_store.py -v
```

Expected: PASS, including the two new tests and the existing cursor tests.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/db/sql/024_mention_source_provider.sql apps/worker/sentiment_monitor/pg_store.py apps/worker/tests/test_pg_store.py
git commit -m "feat: store scrapeatlas provenance on new scheduled mentions"
```

---

### Task 2: Refuse a scheduled post that is not ScrapeAtlas

**Files:**
- Modify: `apps/worker/sentiment_monitor/scheduler.py` (`scheduled_fetch`, the block that builds `mentions` from `result.posts`)
- Test: `apps/worker/tests/test_scheduler.py`

**Interfaces:**
- Consumes: `fetch_platform` (imported in `scheduler.py`) and `CollectionProviderError` from `sentiment_monitor.sources.normalization`. `CanonicalPost.source_provider` and `CanonicalPost.routes`. `RouteCall.credits_charged`.
- Produces: each mention dict from `scheduled_fetch` includes `source_provider="scrapeatlas"` and `route_ids` equal to `post.routes`. `credits_charged` on the returned dict stays `call.credits_charged`. A post whose `source_provider` is not `"scrapeatlas"`, or whose `routes` is empty, or whose any route does not start with `"scrapeatlas."`, raises `CollectionProviderError("unsupported_provider")` before the function returns mentions. `serve` already calls `finish_scheduled_call` with that credit value. Do not change `reserve_scheduled_call` or `finish_scheduled_call`.

- [ ] **Step 1: Write the failing test**

`apps/worker/tests/test_scheduler.py` already imports `pytest`. Add these imports next to the existing ones, and add `scheduled_fetch` to the existing `from sentiment_monitor.scheduler import (` list:

```python
from sentiment_monitor.providers.canonical import CanonicalPost, PlatformFetch, RouteCall
from sentiment_monitor.sources.normalization import CollectionProviderError
```

Append the tests:

```python
def _post(platform: str, route: str, provider: str = "scrapeatlas") -> CanonicalPost:
    return CanonicalPost(
        platform=platform,
        external_id="post-1",
        text="Tukuliling dingin",
        title=None,
        author_name=None,
        author_handle="pelanggan",
        url=f"https://example.invalid/{platform}/post-1",
        published_at="2026-11-01T00:00:00Z",
        thumbnail_url=None,
        views=None,
        likes=1,
        replies=0,
        shares=None,
        top_replies=(),
        hashtags=(),
        source_provider=provider,
        routes=(route,),
        raw_ref=f"{provider}:{platform}:post-1",
        collected_at="2026-11-01T00:00:00Z",
    )


@pytest.mark.parametrize(
    ("platform", "route"),
    [
        ("threads", "scrapeatlas.threads.recent"),
        ("tiktok", "scrapeatlas.tiktok.keyword"),
        ("instagram", "scrapeatlas.instagram.posts"),
        ("x", "scrapeatlas.twitter.posts"),
    ],
)
def test_scheduled_fetch_records_scrapeatlas_provenance_and_credits(monkeypatch, platform, route):
    def fake_fetch(fetched_platform, variant, settings, *, env, collected_at, date_window_days, opener):
        assert fetched_platform == platform
        assert env["CARI_PROVIDER_MODE"] == "live"
        assert "fixture" not in env.values()
        call = RouteCall("scrapeatlas", platform, route, "success", 200, 2)
        return PlatformFetch(platform, "scrapeatlas", [_post(platform, route)], [call], "answered", "ok")

    monkeypatch.setattr("sentiment_monitor.scheduler.fetch_platform", fake_fetch)
    result = scheduled_fetch(platform, "tukuliling", api_key="test-key")
    assert result["mentions"][0]["source_provider"] == "scrapeatlas"
    assert result["mentions"][0]["route_ids"] == (route,)
    assert result["credits_charged"] == 2


def test_scheduled_fetch_refuses_a_non_scrapeatlas_post(monkeypatch):
    def fake_fetch(*_args, **_kwargs):
        call = RouteCall("official_x", "x", "official_x.search", "success", 200, 1)
        post = _post("x", "official_x.search", "official_x")
        return PlatformFetch("x", "official_x", [post], [call], "answered", "ok")

    monkeypatch.setattr("sentiment_monitor.scheduler.fetch_platform", fake_fetch)
    with pytest.raises(CollectionProviderError) as caught:
        scheduled_fetch("x", "tukuliling", api_key="test-key")
    assert caught.value.code == "unsupported_provider"
```

`CanonicalPost.platform` accepts `threads`, `tiktok`, `instagram`, and `x`. `source_provider` is a `str`, so `"official_x"` is a legal argument on the refusing test.

- [ ] **Step 2: Run test to verify it fails**

Run from `apps/worker`:

```bash
python -m pytest tests/test_scheduler.py::test_scheduled_fetch_records_scrapeatlas_provenance_and_credits tests/test_scheduler.py::test_scheduled_fetch_refuses_a_non_scrapeatlas_post -v
```

Expected: FAIL. `source_provider` is missing from the mention dict (`KeyError`), and a non-ScrapeAtlas post is returned instead of `CollectionProviderError`.

- [ ] **Step 3: Write minimal implementation**

In `scheduled_fetch`, replace the `mentions = [{ ... } for post in result.posts]` comprehension with:

```python
    mentions = []
    for post in result.posts:
        routes = tuple(post.routes)
        if post.source_provider != "scrapeatlas" or not routes or any(
            not route.startswith("scrapeatlas.") for route in routes
        ):
            raise CollectionProviderError(
                "unsupported_provider",
                http_status=call.http_status if call else None,
                credits_charged=call.credits_charged if call else None,
                route_events=events,
            )
        mentions.append({
            "external_id": post.external_id,
            "excerpt": post.text,
            "url": post.url,
            "author": post.author_handle or post.author_name,
            "posted_at": post.published_at,
            "variant": variant,
            "route_ids": routes,
            "intent": getattr(variant, "intent", "phrase"),
            "title": post.title,
            "hashtags": post.hashtags,
            "source_provider": "scrapeatlas",
        })
```

`call` and `events` are already assigned above this block. Keep the `return` that sets `credits_charged` from `call.credits_charged`. Do not import `collect.py`. Do not read `CARI_PROVIDER_MODE` from the process environment inside `scheduled_fetch`.

- [ ] **Step 4: Run test to verify it passes**

Run from `apps/worker`:

```bash
python -m pytest tests/test_scheduler.py::test_scheduled_fetch_records_scrapeatlas_provenance_and_credits tests/test_scheduler.py::test_scheduled_fetch_refuses_a_non_scrapeatlas_post tests/test_pg_store.py::test_scheduled_provenance_is_scrapeatlas_or_absent -v
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/worker/sentiment_monitor/scheduler.py apps/worker/tests/test_scheduler.py
git commit -m "feat: reject non-ScrapeAtlas posts in scheduled fetch"
```

---

### Task 3: Match the 7-day included-bucket count on Ringkasan and Sebutan

**Files:**
- Create: `apps/web/src/monitor/window-counts.ts`
- Create: `apps/web/src/monitor/window-counts.test.ts`
- Modify: `apps/web/src/monitor/dashboard.ts` (`DashboardModel`, `buildDashboard`)
- Modify: `apps/web/src/components/dashboard-screen.tsx` (the panel titled `Sebutan dinilai`)
- Modify: `apps/web/src/components/monitor/mentions-view.tsx` (`MentionsScreen`)
- Modify: `apps/web/src/components/dashboard-screen.test.tsx` (`touchModel`)
- Test: `apps/web/src/monitor/monitor.test.ts` (one new `it` next to the existing `buildDashboard` cases)

**Interfaces:**
- Consumes: `PresentedMention` from `apps/web/src/monitor/present.ts` (`bucket`, `source`, `postedAt`, `collectedAt`). `mentionInWindow` from `apps/web/src/monitor/range.ts`.
- Produces: `includedBucketMentions(mentions: readonly PresentedMention[], start: Date, end: Date, source: string): PresentedMention[]`. A row is included when `bucket === "included"`, `mentionInWindow(mention, start, end)` is true, and `source` is `""` or `"all"` or equal to `mention.source`. `buildDashboard(...).includedBucket` is that array's `length` for `window.start`, `window.end`, and `input.source`. `score.included` is unchanged.

- [ ] **Step 1: Write the failing test**

Create `apps/web/src/monitor/window-counts.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { presentMention, type StoredMention } from "./present";
import { rangeWindow } from "./range";
import { includedBucketMentions } from "./window-counts";

const approved = {
  approved: true,
  relevanceExcludeMax: 0.2,
  relevanceIncludeMin: 0.8,
  sentimentConfidenceMin: 0.75,
  topicNoulMin: 0.7,
  attentionNegativeConfidenceMin: 0.8,
  fallbackTopicId: null,
};

function stored(overrides: Partial<StoredMention> = {}): StoredMention {
  return {
    id: "m1",
    source: "threads",
    excerpt: "Tukuliling dingin",
    url: null,
    author: "pelanggan",
    postedAt: "2026-11-01T00:00:00.000Z",
    collectedAt: "2026-11-01T00:05:00.000Z",
    scoringStatus: "succeeded",
    sourcePostUnavailable: false,
    readAt: null,
    relevanceNoul: 0.95,
    sentiment: "positive",
    sentimentConfidence: 0.9,
    topicNouls: [],
    correction: null,
    correctionAt: null,
    attentionId: null,
    attentionUnread: false,
    associationStatuses: [],
    ...overrides,
  };
}

describe("included bucket window", () => {
  it("counts included rows in the 7-day window and leaves mixed out of the score", () => {
    const now = new Date("2026-11-01T12:00:00.000Z");
    const window = rangeWindow("7", now);
    const positive = presentMention(stored({ id: "positive" }), approved);
    const mixed = presentMention(stored({
      id: "mixed",
      scoringStatus: "succeeded",
      sentiment: null,
      relevanceNoul: null,
      triage: {
        status: "completed",
        judgment: {
          destination: "mention",
          origin: "opencode",
          relevanceTier: "literal_match",
          sentiment: "mixed",
          reason: "non_actionable",
          issueCategory: null,
          verifiedExcerpt: null,
        },
      },
    }), approved);
    const pending = presentMention(stored({
      id: "pending",
      scoringStatus: "pending",
      sentiment: null,
      relevanceNoul: null,
      sentimentConfidence: null,
    }), approved);
    const older = presentMention(stored({ id: "older", postedAt: "2026-10-01T00:00:00.000Z" }), approved);
    const mentions = [positive, mixed, pending, older];
    const included = includedBucketMentions(mentions, window.start, window.end, "all");
    const model = buildDashboard({
      mentions,
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
    });

    expect(positive.bucket).toBe("included");
    expect(mixed.bucket).toBe("included");
    expect(mixed.sentiment).toBe("mixed");
    expect(pending.bucket).toBe("pending");
    expect(included.map((mention) => mention.id).sort()).toEqual(["mixed", "positive"]);
    expect(model.includedBucket).toBe(2);
    expect(model.score.kind).toBe("score");
    if (model.score.kind === "score") expect(model.score.included).toBe(1);
  });
});
```

`model.score.included` stays 1 because mixed sentiment is outside `isCounted`. `includedBucket` stays 2.

In `apps/web/src/components/dashboard-screen.test.tsx`, add this `it` inside `describe("dashboard stale range and triage labels")`. `touchModel` does not yet have `includedBucket`; this test builds its own model.

```tsx
  it("shows the included-bucket count separately from the scored count", () => {
    const model = { ...touchModel(), includedBucket: 9 };
    render(
      <DashboardScreen
        {...base}
        brandName="Kedai Contoh"
        projectId="p1"
        outcome="succeeded"
        collection={null}
        model={model}
      />,
    );
    expect(screen.getByText("9 sebutan termasuk")).toBeTruthy();
  });
```

`touchModel()` returns `score.included: 7`. The scored count stays on the panel. The new line is `9 sebutan termasuk`. Step 3 adds `includedBucket` to the type and to `touchModel`.

In `apps/web/src/components/monitor/mentions-empty.test.tsx`, add:

```tsx
it("shows the same included-bucket label the dashboard uses", () => {
  const mention = {
    ...complaint(),
    id: "included-1",
    bucket: "included" as const,
    needsAttention: false,
  };
  render(<MentionsScreen workspace={{ ...workspace(true), mentions: [mention] }} now="2026-11-01T00:00:00.000Z" mode="sebutan" page={1} range="7" source="" query="" />);
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
});
```

`complaint()` already returns `bucket: "included"` and `postedAt: "2026-11-01T00:00:00.000Z"`. The `now` prop is that same instant, so the row is inside the 7-day window. The override keeps the row in the included bucket.

- [ ] **Step 2: Run test to verify it fails**

Run from the repo root:

```bash
npm test --prefix apps/web -- src/monitor/window-counts.test.ts src/components/dashboard-screen.test.tsx src/components/monitor/mentions-empty.test.tsx
```

Expected: FAIL. `./window-counts` cannot be resolved, `model.includedBucket` is missing, and the text `sebutan termasuk` is not rendered.

- [ ] **Step 3: Write minimal implementation**

Create `apps/web/src/monitor/window-counts.ts`:

```ts
import type { PresentedMention } from "./present";
import { mentionInWindow } from "./range";

export function includedBucketMentions(
  mentions: readonly PresentedMention[],
  start: Date,
  end: Date,
  source: string,
): PresentedMention[] {
  return mentions.filter((mention) => {
    if (mention.bucket !== "included") return false;
    if (source !== "" && source !== "all" && mention.source !== source) return false;
    return mentionInWindow(mention, start, end);
  });
}
```

In `apps/web/src/monitor/dashboard.ts`, import the function:

```ts
import { includedBucketMentions } from "./window-counts";
```

Add `includedBucket: number;` to `DashboardModel` after `mixedInRange?: number;`.

Inside `buildDashboard`, after `const window = rangeWindow(...)`, the returned object gains:

```ts
    includedBucket: includedBucketMentions(input.mentions, window.start, window.end, input.source).length,
```

Do not change `isCounted`, `counts`, or `score.included`.

In `touchModel()` in `apps/web/src/components/dashboard-screen.test.tsx`, add `includedBucket: 7` next to `partial: false` so the object still satisfies `DashboardModel`.

In the `Sebutan dinilai` panel in `apps/web/src/components/dashboard-screen.tsx`, after the scored count `<p className="mt-2 text-[32px] ...">`, add:

```tsx
                {props.model ? (
                  <p className="mt-2 text-xs text-muted-foreground">{formatNumber(props.model.includedBucket)} sebutan termasuk</p>
                ) : null}
```

`formatNumber` is already imported in that file.

In `apps/web/src/components/monitor/mentions-view.tsx`, import:

```ts
import { includedBucketMentions } from "@/monitor/window-counts";
```

Inside `MentionsScreen`, after `const window = rangeWindow(...)`:

```ts
  const includedBucket = includedBucketMentions(props.workspace.mentions, window.start, window.end, props.source).length;
```

When `props.mode === "sebutan"`, render this above the result list, still inside the project branch, after `FilterBar`:

```tsx
            <p className="text-xs text-muted-foreground">{formatNumber(includedBucket)} sebutan termasuk</p>
```

`formatNumber` is not imported there today. Add it to the existing import from `@/monitor/format`:

```ts
import { formatNumber, formatRelative, formatWib, formatWibClock } from "@/monitor/format";
```

Leave the `dari {searched.length} sebutan` line as the full filtered list length. Pending, failed, and policy-unapproved rows stay on the list. They are not part of `sebutan termasuk`.

- [ ] **Step 4: Run test to verify it passes**

Run from the repo root:

```bash
npm test --prefix apps/web -- src/monitor/window-counts.test.ts src/components/dashboard-screen.test.tsx src/components/monitor/mentions-empty.test.tsx src/monitor/monitor.test.ts src/monitor/undated-window.test.tsx
```

Expected: PASS. `monitor.test.ts` and `undated-window.test.tsx` call `buildDashboard` and only read fields they already used. They must stay green.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/monitor/window-counts.ts apps/web/src/monitor/window-counts.test.ts apps/web/src/monitor/dashboard.ts apps/web/src/components/dashboard-screen.tsx apps/web/src/components/dashboard-screen.test.tsx apps/web/src/components/monitor/mentions-view.tsx apps/web/src/components/monitor/mentions-empty.test.tsx
git commit -m "feat: share the 7-day included mention count"
```

---

### Task 4: Keep the Cari list scroll position across Tinjau

**Files:**
- Create: `apps/web/src/components/monitor/cari/review-scroll.ts`
- Create: `apps/web/src/components/monitor/cari/review-scroll.test.ts`
- Modify: `apps/web/src/components/monitor/cari/search-screen.tsx` (`openReview`, the `ResultReviewDialog` `onClose`)
- Test: `apps/web/src/components/monitor/cari/search-screen.test.tsx`

**Interfaces:**
- Consumes: `window.scrollY` at the moment Tinjau opens. `SearchDetail` already owns `openReview` and `ResultReviewDialog`.
- Produces: `rememberScroll(readTop: () => number): () => number`. The returned function yields the number `readTop` returned. `closeReview` calls `window.scrollTo({ top, left: window.scrollX || 0, behavior: "instant" })` on the next animation frame. Undo stays `undoCariRouteAction` in `result-review-dialog.tsx`. Do not change that action.

- [ ] **Step 1: Write the failing test**

Create `apps/web/src/components/monitor/cari/review-scroll.test.ts`:

```ts
import { expect, it } from "vitest";
import { rememberScroll } from "./review-scroll";

it("returns the scroll offset captured before Tinjau opens", () => {
  const restore = rememberScroll(() => 480);
  expect(restore()).toBe(480);
});
```

Append to `apps/web/src/components/monitor/cari/search-screen.test.tsx`:

```tsx
it("restores the page scroll when Tinjau closes", async () => {
  Object.defineProperty(window, "scrollY", { configurable: true, value: 640 });
  const scrollTo = vi.fn();
  window.scrollTo = scrollTo;
  const initial = finishedSnapshot();
  initial.results = [post({ platform: "threads", externalId: "th-1" })];
  vi.mocked(readCariReviewAction).mockResolvedValue({
    ok: true, evidence: initial.results[0], mentionId: null, triage: null, route: { destination: null, revision: null },
  });
  render(<SearchDetail initialSnapshot={initial} reviewEnabled reviewProjectId="active" reviewProjectName="Kedai Contoh" />);
  fireEvent.click(screen.getByRole("button", { name: "Tinjau" }));
  const dialog = screen.getByRole("dialog", { name: "Tinjau unggahan" });
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 640, left: 0, behavior: "instant" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
```

`finishedSnapshot`, `post`, `readCariReviewAction`, `SearchDetail`, `fireEvent`, `screen`, `waitFor`, and `vi` are already in that test file.

- [ ] **Step 2: Run test to verify it fails**

Run from the repo root:

```bash
npm test --prefix apps/web -- src/components/monitor/cari/review-scroll.test.ts src/components/monitor/cari/search-screen.test.tsx
```

Expected: FAIL. `./review-scroll` cannot be resolved, and `scrollTo` is not called with `{ top: 640, left: 0, behavior: "instant" }`.

- [ ] **Step 3: Write minimal implementation**

Create `apps/web/src/components/monitor/cari/review-scroll.ts`:

```ts
export function rememberScroll(readTop: () => number): () => number {
  const top = readTop();
  return () => top;
}
```

In `search-screen.tsx`, import it:

```ts
import { rememberScroll } from "./review-scroll";
```

Next to `const reviewTrigger = useRef<HTMLButtonElement>(null);`:

```ts
  const reviewScroll = useRef<(() => number) | null>(null);
```

Replace `openReview`:

```ts
  function openReview(resultId: string, trigger: HTMLButtonElement) {
    reviewScroll.current = rememberScroll(() => window.scrollY);
    reviewTrigger.current = trigger;
    setSelectedResultId(resultId);
    setReviewOpen(true);
  }

  function closeReview() {
    const top = reviewScroll.current?.() ?? null;
    setReviewOpen(false);
    if (top === null) return;
    requestAnimationFrame(() => {
      window.scrollTo({ top, left: window.scrollX || 0, behavior: "instant" });
    });
  }
```

Change the dialog prop from `onClose={() => setReviewOpen(false)}` to `onClose={closeReview}`.

Do not change `ResultFeed` scroll anchoring. That path keeps a card in view when the result list updates. This task only covers opening and closing Tinjau.

- [ ] **Step 4: Run test to verify it passes**

Run from the repo root:

```bash
npm test --prefix apps/web -- src/components/monitor/cari/review-scroll.test.ts src/components/monitor/cari/search-screen.test.tsx src/components/monitor/cari/result-review-dialog.test.tsx
```

Expected: PASS. The existing focus-return test still finds the trigger after Escape.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/monitor/cari/review-scroll.ts apps/web/src/components/monitor/cari/review-scroll.test.ts apps/web/src/components/monitor/cari/search-screen.tsx apps/web/src/components/monitor/cari/search-screen.test.tsx
git commit -m "feat: restore scroll when Tinjau closes"
```

---

### Task 5: Fail closed on Cari More unless a platform is named

**Files:**
- Modify: `apps/worker/sentiment_monitor/instant_search.py` (`cari_more_enabled`)
- Modify: `apps/web/src/monitor/search/feature.ts` (`cariMorePlatformEnabled`)
- Modify: `apps/web/src/monitor/search/more-source.test.ts` (the `request` helper and the snapshot env stubs)
- Modify: `apps/worker/tests/test_postgres16.py` (the `env` dict in `test_cari_more_keeps_only_new_matches_and_never_redispatches`)
- Modify: `README.md` (the `CARI_MORE_ENABLED` bullet only)
- Create: `apps/worker/tests/test_cari_more_gate.py`
- Create: `apps/web/src/monitor/search/feature.test.ts`

**Interfaces:**
- Consumes: `CARI_MORE_ENABLED` and `CARI_MORE_PLATFORMS` from the `env` mapping passed into the function. Web admission also goes through `cariMoreEnabled`, which already requires `CARI_SEKARANG_ENABLED` and `CARI_MORE_ENABLED`.
- Produces: `cari_more_enabled(env, platform) -> bool`. With no `platform`, the result stays true only when `CARI_MORE_ENABLED` is `1` or `true` (the worker thread may start and then no-op per platform). With a `platform`, the result is true only when that flag is on and `CARI_MORE_PLATFORMS` is a string whose comma-separated items include that platform after `strip`. An unset, non-string, or blank allowlist returns false for every platform. `cariMorePlatformEnabled(platform, env)` returns false unless `cariMoreEnabled(env)` is true and the same allowlist names `platform`. Do not set either flag in config, `.env`, or Railway.

- [ ] **Step 1: Write the failing test**

Create `apps/worker/tests/test_cari_more_gate.py`:

```python
from sentiment_monitor.instant_search import cari_more_enabled


def test_cari_more_admits_only_a_named_platform():
    enabled = {"CARI_MORE_ENABLED": "1"}
    assert cari_more_enabled(enabled, "tiktok") is False
    assert cari_more_enabled({**enabled, "CARI_MORE_PLATFORMS": ""}, "tiktok") is False
    assert cari_more_enabled({**enabled, "CARI_MORE_PLATFORMS": "tiktok"}, "tiktok") is True
    assert cari_more_enabled({**enabled, "CARI_MORE_PLATFORMS": "tiktok"}, "threads") is False
    assert cari_more_enabled({"CARI_MORE_PLATFORMS": "tiktok"}, "tiktok") is False
    assert cari_more_enabled(enabled) is True
    assert cari_more_enabled({}) is False
```

Create `apps/web/src/monitor/search/feature.test.ts`:

```ts
import { expect, it } from "vitest";
import { cariMoreEnabled, cariMorePlatformEnabled } from "./feature";

it("admits Cari More only for a named platform and stays off by default", () => {
  const on = { CARI_SEKARANG_ENABLED: "1", CARI_MORE_ENABLED: "1" };
  expect(cariMoreEnabled({})).toBe(false);
  expect(cariMoreEnabled(on)).toBe(true);
  expect(cariMorePlatformEnabled("tiktok", on)).toBe(false);
  expect(cariMorePlatformEnabled("tiktok", { ...on, CARI_MORE_PLATFORMS: "" })).toBe(false);
  expect(cariMorePlatformEnabled("tiktok", { ...on, CARI_MORE_PLATFORMS: "tiktok" })).toBe(true);
  expect(cariMorePlatformEnabled("threads", { ...on, CARI_MORE_PLATFORMS: "tiktok" })).toBe(false);
  expect(cariMorePlatformEnabled("tiktok", { CARI_MORE_ENABLED: "1", CARI_MORE_PLATFORMS: "tiktok" })).toBe(false);
});
```

The last web assertion is false because `CARI_SEKARANG_ENABLED` is absent. That is the existing `cariMoreEnabled` rule. Do not delete that requirement, and do not turn the flag on outside this test.

- [ ] **Step 2: Run test to verify it fails**

Run from `apps/worker`:

```bash
python -m pytest tests/test_cari_more_gate.py -v
```

Run from the repo root:

```bash
npm test --prefix apps/web -- src/monitor/search/feature.test.ts
```

Expected: FAIL. `cari_more_enabled({"CARI_MORE_ENABLED": "1"}, "tiktok")` is `True` today, and `cariMorePlatformEnabled("tiktok", on)` is `True` today because an unset allowlist returns true.

- [ ] **Step 3: Write minimal implementation**

Replace `cari_more_enabled` in `apps/worker/sentiment_monitor/instant_search.py` with:

```python
def cari_more_enabled(env: Mapping[str, Any], platform: str | None = None) -> bool:
    value = env.get("CARI_MORE_ENABLED")
    if not isinstance(value, str) or value.strip().lower() not in {"1", "true"}:
        return False
    if platform is None:
        return True
    allowlist = env.get("CARI_MORE_PLATFORMS")
    if not isinstance(allowlist, str) or not allowlist.strip():
        return False
    return platform in {item.strip() for item in allowlist.split(",") if item.strip()}
```

Replace `cariMorePlatformEnabled` in `apps/web/src/monitor/search/feature.ts` with:

```ts
export function cariMorePlatformEnabled(platform: string, env: Env = process.env): boolean {
  if (!cariMoreEnabled(env)) return false;
  const platforms = env.CARI_MORE_PLATFORMS;
  if (!platforms?.trim()) return false;
  return platforms.split(",").some((item) => item.trim() === platform);
}
```

In `apps/web/src/monitor/search/more-source.test.ts`, change the `request` helper so the successful call names TikTok. Replace the signature default and the env line:

```ts
function request(customerId = owner, platform = "tiktok", generation = 0, enabled = true, allowlist: string | undefined = "tiktok") {
  return requestMoreSource({
    db, customerId, searchId: search, platform, generation, dailyLimit: 20,
    env: { CARI_SEKARANG_ENABLED: "1", CARI_MORE_ENABLED: enabled ? "1" : "0", CARI_MORE_PLATFORMS: allowlist },
  });
}
```

The existing call `request(owner, "tiktok", 0, true, "reddit, youtube")` still passes an explicit allowlist and must stay. Before `vi.stubEnv("CARI_MORE_ENABLED", "1")` in that test, add:

```ts
    vi.stubEnv("CARI_MORE_PLATFORMS", "tiktok");
```

The later `vi.stubEnv("CARI_MORE_PLATFORMS", "reddit, youtube")` stays and still expects TikTok `more` to be undefined.

In `apps/worker/tests/test_postgres16.py`, change the env in `test_cari_more_keeps_only_new_matches_and_never_redispatches` from:

```python
    env = {"CARI_MORE_ENABLED": "1"}
```

to:

```python
    env = {"CARI_MORE_ENABLED": "1", "CARI_MORE_PLATFORMS": "tiktok"}
```

That string is test-only. Do not copy it into a deploy variable.

In `README.md`, extend the existing `CARI_MORE_ENABLED` bullet. Keep the current sentences. Add this sentence at the end of that bullet:

```markdown
An unset or blank `CARI_MORE_PLATFORMS` admits no platform. This phase does not turn the flag on.
```

- [ ] **Step 4: Run test to verify it passes**

Run from `apps/worker`:

```bash
python -m pytest tests/test_cari_more_gate.py -v
```

Run from the repo root:

```bash
npm test --prefix apps/web -- src/monitor/search/feature.test.ts src/monitor/search/more-source.test.ts
```

Expected: PASS. `more-source.test.ts` still admits one TikTok page when the allowlist is `tiktok`, and it still rejects `reddit, youtube`.

If `POSTGRES_TEST_URL` is set, also run from `apps/worker`:

```bash
python -m pytest tests/test_postgres16.py::test_cari_more_keeps_only_new_matches_and_never_redispatches -v
```

Expected: PASS, or skip when `POSTGRES_TEST_URL` is unset. Do not start a database to flip a flag.

- [ ] **Step 5: Commit**

```bash
git add apps/worker/sentiment_monitor/instant_search.py apps/worker/tests/test_cari_more_gate.py apps/worker/tests/test_postgres16.py apps/web/src/monitor/search/feature.ts apps/web/src/monitor/search/feature.test.ts apps/web/src/monitor/search/more-source.test.ts README.md
git commit -m "fix: require a Cari More platform allowlist"
```

---

## Self-review

Spec coverage:

| Phase 1 requirement | Where this plan handles it |
| --- | --- |
| Import ≤20, triage classification, Perlu perhatian / Belum yakin | Already implemented. Listed under "Already implemented". No new task, because a new test would pass. The pilot flag stays off. |
| OpenCode admissions cap of 20 | Already `DAILY_ADMISSIONS` and `test_concurrent_workers_reserve_at_most_twenty_admissions`. Not changed. |
| Inbox labels for deferred triage | Already `TRIAGE_STATUS_LABEL.deferred` = `Penilaian ditunda`, rendered for a pending triage row in `mentions-view.tsx`. Not a new screen. |
| Tinjau route and undo | Already `routeCariResult` / `undoCariRoute` and `review-routing.test.ts`. Task 4 adds the missing scroll restore. |
| Scheduled `source_provider=scrapeatlas` and credits | Task 1 persists the column. Task 2 puts it on Threads, TikTok, Instagram, and X and refuses any other provider. Credits stay on `scheduled_fetch` → `finish_scheduled_call`. |
| 7-day included-bucket count | Task 3. The score denominator stays `isCounted` and is asserted separately from `includedBucket`. |
| Cari More where a platform is named | Task 5. The flags stay off. An unset allowlist admits nobody. |
| UX motion refresh and shell rebuild | Excluded by the global constraints. |
| Lenses, PDF, crisis, competitor comparison, Google News, Gemini narrative | Excluded. No files in those areas are in the task list. |

Placeholder scan: each task has a failing test, the command, the code, the pass command, and the commit. No step says "add tests" without the test body.

Type consistency:

- `scheduled_source_provider` returns `"scrapeatlas" | None`. Task 2 writes the string `"scrapeatlas"` only after the route check.
- `includedBucketMentions(mentions, start, end, source)` is the only filter. `DashboardModel.includedBucket` is a `number` from `.length`.
- `rememberScroll(readTop)` returns `() => number`.
- `cari_more_enabled(env, platform)` and `cariMorePlatformEnabled(platform, env)` both treat a missing allowlist as no platforms. The web function also requires `cariMoreEnabled(env)`, which still requires `CARI_SEKARANG_ENABLED`.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-12-18-pantau-depth.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
