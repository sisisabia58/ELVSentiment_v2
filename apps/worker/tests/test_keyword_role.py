from sentiment_monitor.keyword_role import BRAND_MONITORING_ROLES, VALID_ROLES, parse_keyword_role


def test_valid_roles_match_typescript():
    assert VALID_ROLES == ("brand", "product", "spokesperson", "competitor")
    assert BRAND_MONITORING_ROLES == ("brand", "product", "spokesperson")


def test_parse_keyword_role_defaults_to_brand():
    assert parse_keyword_role("competitor") == "competitor"
    assert parse_keyword_role("spokesperson") == "spokesperson"
    assert parse_keyword_role(None) == "brand"
    assert parse_keyword_role("unknown") == "brand"