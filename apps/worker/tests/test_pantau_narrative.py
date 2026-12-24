import json
from pathlib import Path

import pytest

from sentiment_monitor.gemini import DemoGemini, GeminiError, GeminiResult, ScriptedGemini, build_generation_body
from sentiment_monitor.pantau_narrative import (
    PANTAU_NARRATIVE_SCHEMA,
    generate_pantau_narrative,
    validate_narrative_numbers,
)

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "pantau_snapshot_v1.json"


def load_fixture() -> dict:
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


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


def test_pantau_narrative_gemini_response_schema_is_live_compatible():
    body = build_generation_body(
        system="sistem",
        user="snapshot",
        schema=PANTAU_NARRATIVE_SCHEMA,
        max_output_tokens=2048,
    )
    encoded = json.dumps(body["generationConfig"]["responseSchema"])
    for banned in ("additionalProperties", "$ref", '"const"', "anyOf", "oneOf"):
        assert banned not in encoded
    score = body["generationConfig"]["responseSchema"]["properties"]["angka"]["properties"]["score"]
    assert score["type"] == "integer"
    assert score["nullable"] is True


def test_validate_narrative_numbers_rejects_drift():
    snapshot = load_fixture()
    body = matching_body(snapshot)
    body["angka"]["positif"] = body["angka"]["positif"] + 1
    with pytest.raises(GeminiError, match="number_drift"):
        validate_narrative_numbers(body, snapshot)


def test_golden_snapshot_number_parity():
    snapshot = load_fixture()
    client = ScriptedGemini([GeminiResult(matching_body(snapshot), "script", 0, 0, 0.0)])
    out = generate_pantau_narrative(snapshot, client=client)
    assert out["body"]["angka"]["total"] == snapshot["totals"]["total"]


def test_demo_provider_returns_matching_numbers():
    snapshot = load_fixture()
    out = generate_pantau_narrative(snapshot, client=DemoGemini())
    validate_narrative_numbers(out["body"], snapshot)
    ringkasan = out["body"]["ringkasan"]
    totals = snapshot["totals"]
    assert str(snapshot["score"]) in ringkasan or f"+{snapshot['score']}" in ringkasan
    assert str(totals["total"]) in ringkasan
    assert str(totals["positif"]) in ringkasan