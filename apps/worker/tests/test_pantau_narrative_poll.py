import json
from pathlib import Path
from uuid import uuid4

import pytest

from sentiment_monitor.gemini import GeminiError, GeminiResult, ScriptedGemini
from sentiment_monitor.pantau_narrative import run_pantau_narrative_poll

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "pantau_snapshot_v1.json"
ENABLED = {"PANTAU_NARRATIVE_ENABLED": "1", "PANTAU_NARRATIVE_AI_PROVIDER": "demo"}


def matching_body(snapshot: dict) -> dict:
    totals = snapshot["totals"]
    return {
        "ringkasan": "Narasi uji.",
        "wawasan": ["Wawasan satu."],
        "angka": {
            "positif": totals["positif"],
            "netral": totals["netral"],
            "negatif": totals["negatif"],
            "total": totals["total"],
            "includedBucket": snapshot["includedBucket"],
            "score": snapshot["score"],
            "topik": snapshot["topics"],
            "shareOfCollectedMentions": snapshot["shareOfCollectedMentions"],
        },
    }


def seed_narrative(prod_db, *, status="pending"):
    snapshot = json.loads(FIXTURE.read_text(encoding="utf-8"))
    project_id = uuid4()
    db = prod_db.admin
    db.execute("insert into projects values (%s, %s, 'Tukuliling', now(), false)", (project_id, prod_db.customer))
    db.execute(
        """
        insert into pantau_narratives (
          project_id, customer_id, range_key, source_key, snapshot_hash, snapshot_json, status
        ) values (%s, %s, '7', 'all', 'hash', %s::jsonb, %s)
        """,
        (project_id, prod_db.customer, json.dumps(snapshot), status),
    )
    return project_id


@pytest.fixture
def narrative_db(prod_db):
    try:
        yield prod_db
    finally:
        prod_db.admin.execute("delete from pantau_narratives")
        prod_db.admin.execute("delete from projects")


def test_poll_marks_row_done_with_scripted_gemini(narrative_db):
    project_id = seed_narrative(narrative_db)
    snapshot = json.loads(FIXTURE.read_text(encoding="utf-8"))
    client = ScriptedGemini([GeminiResult(matching_body(snapshot), "script", 0, 0, 0.0)])
    assert run_pantau_narrative_poll(narrative_db.connect, client=client, env=ENABLED) == 1
    row = narrative_db.admin.execute(
        "select status, generated_json->>'ringkasan' as ringkasan from pantau_narratives where project_id = %s",
        (project_id,),
    ).fetchone()
    assert row["status"] == "done"
    assert row["ringkasan"] == "Narasi uji."


def test_poll_marks_missing_key_failed(narrative_db):
    project_id = seed_narrative(narrative_db)

    class MissingKey:
        def generate_json(self, **_kwargs):
            raise GeminiError("missing_key")

    run_pantau_narrative_poll(narrative_db.connect, client=MissingKey(), env={**ENABLED, "PANTAU_NARRATIVE_AI_PROVIDER": "gemini"})
    row = narrative_db.admin.execute(
        "select status, failure_code from pantau_narratives where project_id = %s",
        (project_id,),
    ).fetchone()
    assert row == {"status": "failed", "failure_code": "missing_key"}