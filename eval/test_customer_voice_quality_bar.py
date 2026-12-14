import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RATE_KEYS = (
    "relevance_max_error_rate",
    "sentiment_max_error_rate",
    "topic_min_exact_agreement",
    "uncertain_routing_min_recall",
)
UNCHANGED_FLAGS = {
    "stack_reviewed": False,
    "credential_policy": True,
    "scoring_policy": True,
    "topic_labels": True,
    "topic_counting": True,
    "overview_formula": False,
    "jev_fallback_rule": False,
    "eval_criteria": False,
    "threads_public_search_demonstrated": False,
    "x_cost_understood": False,
    "reduced_source_launch": None,
    "high_impact": False,
}


def test_customer_voice_quality_bar_is_approved():
    criteria = json.loads((ROOT / "config" / "eval-criteria.json").read_text(encoding="utf-8"))
    flags = json.loads((ROOT / "config" / "launch-approvals.json").read_text(encoding="utf-8"))
    assert set(criteria) == {"approved", "includes_informal_indonesian", *RATE_KEYS}
    assert criteria["approved"] is True
    assert criteria["includes_informal_indonesian"] is True
    for key in RATE_KEYS:
        value = criteria[key]
        assert isinstance(value, (int, float)) and not isinstance(value, bool)
        assert 0 <= value <= 1
    assert flags["eval_criteria"] is True
    recorded = dict(flags)
    recorded["eval_criteria"] = False
    assert recorded == UNCHANGED_FLAGS