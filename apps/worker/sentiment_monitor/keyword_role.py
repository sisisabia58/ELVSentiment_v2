from __future__ import annotations

VALID_ROLES = ("brand", "product", "spokesperson", "competitor")
BRAND_MONITORING_ROLES = ("brand", "product", "spokesperson")


def parse_keyword_role(raw: str | None) -> str:
    if raw in VALID_ROLES:
        return raw
    return "brand"