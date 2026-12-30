"""TDD tests for Part 1.1 (warn banned first) and Part 1.2 (shared crop synonyms)."""
from __future__ import annotations

from datetime import date

from app.rules.verdict import (
    BanRuleRecord,
    CoverageInfo,
    VerdictQuery,
    evaluate_verdict,
)


def test_shared_normalize_crop_exists_in_matcher() -> None:
    from app.matching.matcher import normalize_crop

    assert normalize_crop("Jowar") == "sorghum"
    assert normalize_crop("bhindi") == "okra"
    assert normalize_crop("  Soybean ") == "soybean"


def test_banned_verdict_does_not_require_pest() -> None:
    ban = BanRuleRecord(
        id=1,
        source_id=1,
        source_list="CIB&RC banned",
        source_as_on=date(2026, 10, 31),
        ingredient="paraquat dichloride",
        crop=None,
        status="banned",
        notification_ref="S.O. 123(E)",
        effective_on=None,
        note="Banned",
        page=1,
        verified_at=date(2026, 10, 31),
    )
    res = evaluate_verdict(
        VerdictQuery(crop="soybean", pest=None, ingredient="paraquat dichloride"),
        [],
        [ban],
        CoverageInfo(crop_complete=True, ban_list_complete=True, ban_source_as_on=date(2026, 10, 31)),
    )
    assert res.status == "banned"
