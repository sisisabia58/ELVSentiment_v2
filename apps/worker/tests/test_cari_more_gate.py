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
