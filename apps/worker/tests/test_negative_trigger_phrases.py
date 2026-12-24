from uuid import uuid4

import pytest

from sentiment_monitor.gemini import GeminiResult, ScriptedGemini
from sentiment_monitor.mention_triage import TriageDecision
from sentiment_monitor.negative_trigger_phrases import (
    extract_trigger_phrases_gemini,
    normalize_trigger_phrases,
    phrases_from_triage_excerpt,
    run_negative_trigger_phrases_poll,
)

BODY = "Saldo kepotong di Tukuliling, minumannya nggak keluar"
EXCERPT = "minumannya nggak keluar"
ENABLED = {"PANTAU_FILTER_TRIAGE_ENABLED": "true", "CARI_AI_PROVIDER": "demo"}


def test_phrases_from_triage_excerpt_trims():
    assert phrases_from_triage_excerpt(f"  {EXCERPT}  ") == [EXCERPT]
    assert phrases_from_triage_excerpt("") == []


def test_normalize_requires_verbatim_substring():
    assert normalize_trigger_phrases([EXCERPT, "tidak ada"], BODY) == [EXCERPT]


def test_extract_validates_gemini_output():
    client = ScriptedGemini([GeminiResult({"phrases": [EXCERPT, EXCERPT]}, "script", 0, 0, 0.0)])
    phrases = extract_trigger_phrases_gemini(brand_name="Tukuliling", post_text=BODY, client=client)
    assert phrases == [EXCERPT]


def seed_jev_negative(prod_db):
    project_id = uuid4()
    mention_id = uuid4()
    db = prod_db.admin
    db.execute("insert into projects values (%s, %s, 'Tukuliling', now(), false)", (project_id, prod_db.customer))
    db.execute(
        """
        insert into mentions (
          id, customer_id, project_id, source, external_id, excerpt, posted_at, collected_at,
          matched_variants, scoring_status
        ) values (%s, %s, %s, 'threads', 'ext-1', %s, now(), now(), '{}', 'succeeded')
        """,
        (mention_id, prod_db.customer, project_id, BODY),
    )
    db.execute(
        """
        insert into jev_results (
          mention_id, customer_id, provider, model, raw_response, relevance_noul, sentiment,
          sentiment_confidence, topic_nouls, created_at
        ) values (%s, %s, 'typesafe', 'test', '{}', 1, 'negative', 1, '[]', now())
        """,
        (mention_id, prod_db.customer),
    )
    return mention_id


@pytest.fixture
def trigger_db(prod_db):
    try:
        yield prod_db
    finally:
        prod_db.admin.execute("delete from jev_results")
        prod_db.admin.execute("delete from pantau_triage_judgments")
        prod_db.admin.execute("delete from pantau_triage_jobs")
        prod_db.admin.execute("delete from mentions")
        prod_db.admin.execute("delete from projects")


def test_poll_persists_phrases_for_jev_negative(trigger_db):
    mention_id = seed_jev_negative(trigger_db)
    client = ScriptedGemini([GeminiResult({"phrases": [EXCERPT]}, "script", 0, 0, 0.0)])
    assert run_negative_trigger_phrases_poll(trigger_db.connect, client=client, env={"CARI_AI_PROVIDER": "demo"}) == 1
    row = trigger_db.admin.execute(
        "select negative_trigger_phrases from mentions where id = %s",
        (mention_id,),
    ).fetchone()
    assert row["negative_trigger_phrases"] == [EXCERPT]


def test_triage_persist_writes_excerpt(trigger_db):
    mention_id = seed_jev_negative(trigger_db)
    from sentiment_monitor.negative_trigger_phrases import persist_triage_trigger_phrases

    decision = TriageDecision(
        "attention", "opencode", "literal_match", "negative", "actionable", "firsthand_complaint",
        "payment", EXCERPT, "fixture",
    )
    trigger_db.admin.execute("begin")
    persist_triage_trigger_phrases(trigger_db.admin, mention_id, trigger_db.customer, decision)
    trigger_db.admin.execute("commit")
    row = trigger_db.admin.execute(
        "select negative_trigger_phrases from mentions where id = %s",
        (mention_id,),
    ).fetchone()
    assert row["negative_trigger_phrases"] == [EXCERPT]