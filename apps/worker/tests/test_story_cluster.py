from sentiment_monitor.story_cluster import normalize_story_text, story_cluster_key


def test_story_cluster_key_matches_normalized_titles():
    first = story_cluster_key(title="Indomie Menang Penghargaan", url="https://a.example/1", excerpt="")
    second = story_cluster_key(title="Indomie Menang Penghargaan!", url="https://b.example/2", excerpt="")
    assert first == second


def test_normalize_story_text_collapses_whitespace():
    assert normalize_story_text("  Kopi  Dingin!!  ") == "kopi dingin"