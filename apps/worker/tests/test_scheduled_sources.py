from sentiment_monitor.providers.capabilities import DEFAULT_SETTINGS
from sentiment_monitor.scheduled_sources import scheduled_source_collectible


def test_scheduled_source_collectible_treats_google_news_as_serper_only():
    env_with = {"SERPER_API_KEY": "key"}
    env_without: dict[str, str] = {}
    assert scheduled_source_collectible("google_news", DEFAULT_SETTINGS, env_with) is True
    assert scheduled_source_collectible("google_news", DEFAULT_SETTINGS, env_without) is False


def test_scheduled_source_collectible_respects_provider_off_for_scrapeatlas_sources():
    env = {"SCRAPEATLAS_API_KEY": "sa"}
    settings = dict(DEFAULT_SETTINGS)
    settings["x"] = settings["x"].__class__(platform="x", provider="off")
    assert scheduled_source_collectible("x", settings, env) is False
    assert scheduled_source_collectible("threads", settings, env) is True