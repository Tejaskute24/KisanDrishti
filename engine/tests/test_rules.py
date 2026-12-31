from datetime import date, datetime, timezone
from decimal import Decimal

from app.rules.dose import compute_dose
from app.rules.verdict import (
    BanRuleRecord,
    CoverageInfo,
    RegistryRowRecord,
    VerdictQuery,
    evaluate_verdict,
)
from app.templates.renderer import number_check, render_verdict_speech

NOW = datetime(2026, 9, 30, tzinfo=timezone.utc)
USE_DATE = date(2026, 9, 30)
BAN_DATE = date(2026, 10, 31)


def _sample_row(**overrides) -> RegistryRowRecord:
    base = dict(
        id=1,
        source_id=1,
        source_list="CIB&RC use",
        source_as_on=USE_DATE,
        page=12,
        row_no=4,
        crop="soybean",
        pest="stem_fly",
        ingredient="lambda-cyhalothrin",
        formulation="5% EC",
        percent=Decimal(5),
        dose_ai_g_per_ha=Decimal(15),
        dose_product_per_ha=None,
        dose_product_unit="ml",
        dose_text="15 g a.i./ha",
        wait_days=31,
        verified_at=NOW,
    )
    base.update(overrides)
    return RegistryRowRecord(**base)


def _sample_ban(**overrides) -> BanRuleRecord:
    base = dict(
        id=10,
        source_id=2,
        source_list="CIB&RC banned",
        source_as_on=BAN_DATE,
        ingredient="paraquat",
        crop=None,
        status="banned",
        notification_ref="SO-1234",
        effective_on=date(2020, 1, 1),
        note="Banned for use.",
        page=2,
        verified_at=NOW,
    )
    base.update(overrides)
    return BanRuleRecord(**base)


def test_dose_conversion_5_percent():
    res = compute_dose(
        dose_text="15 g a.i./ha",
        ai_g_per_ha=Decimal(15),
        percent=Decimal(5),
        dose_product_per_ha=None,
        dose_product_unit="ml",
    )
    assert res.product_per_acre_approx == 121
    assert res.unit == "ml"


def test_verdict_registered_with_wait():
    v = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="lambda-cyhalothrin"),
        [_sample_row()],
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "registered"
    assert v.wait_days == 31
    assert v.dose is not None
    assert v.dose["product_per_acre_approx"] == 121


def test_verdict_null_wait_stays_none_never_zero():
    v = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="lambda-cyhalothrin"),
        [_sample_row(wait_days=None)],
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "registered"
    assert v.wait_days is None


def test_verdict_unverified_ban_returns_unknown():
    v = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="paraquat"),
        [],
        [_sample_ban(verified_at=None)],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=False,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "unknown"
    assert v.reason == "ban_unchecked"


def test_verdict_banned_overrides_use_row_and_hides_dose():
    v = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="paraquat"),
        [_sample_row(ingredient="paraquat")],
        [_sample_ban()],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "banned"
    assert v.dose is None
    assert v.ban is not None


def test_verdict_not_approved_requires_complete_coverage():
    v_incomplete = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="other-chem"),
        [],
        [],
        CoverageInfo(
            crop_complete=False,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v_incomplete.status == "unknown"
    assert v_incomplete.reason == "crop_not_covered"

    v_complete = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="other-chem"),
        [],
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v_complete.status == "not_approved"
    assert v_complete.dose is None


def test_verdict_pest_unsure_returns_unknown():
    v = evaluate_verdict(
        VerdictQuery(
            crop="soybean", pest="other_or_not_sure", ingredient="lambda-cyhalothrin"
        ),
        [_sample_row()],
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "unknown"
    assert v.reason == "pest_unsure"


def test_verdict_incomplete_ban_list_blocks_registered():
    v = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="lambda-cyhalothrin"),
        [_sample_row()],
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=False,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "unknown"
    assert v.reason == "ban_list_incomplete"


def test_verdict_formulation_disambiguation():
    rows = [
        _sample_row(id=1, formulation="5% EC"),
        _sample_row(id=2, formulation="4.9% CS", percent=Decimal("4.9")),
    ]
    v = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem_fly", ingredient="lambda-cyhalothrin"),
        rows,
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=USE_DATE,
            ban_source_as_on=BAN_DATE,
        ),
    )
    assert v.status == "unknown"
    assert v.ask_formulation_choices == ["4.9% CS", "5% EC"]


def test_number_check_blocks_invented_number():
    verdict = {
        "status": "registered",
        "ingredient": "lambda-cyhalothrin",
        "formulation": "5% EC",
        "crop": "soybean",
        "dose": {"text": "15 g a.i./ha"},
        "wait_days": 31,
    }
    assert number_check("Dose is 15 g a.i./ha, wait 31 days.", verdict) is True
    assert number_check("Dose is 999 ml, wait 31 days.", verdict) is False
    assert number_check("मात्रा १५, प्रतीक्षा ३१ दिवस", verdict) is True
    assert number_check("मात्रा ५००, प्रतीक्षा ३१ दिवस", verdict) is False
    assert "31" in render_verdict_speech("en", verdict)


def test_listed_for_other_pests_is_not_reported_as_unapproved_for_the_crop() -> None:
    cov = CoverageInfo(
        crop_complete=True, ban_list_complete=True, use_source_as_on=USE_DATE, ban_source_as_on=BAN_DATE
    )
    query = VerdictQuery(crop="soybean", pest="girdle beetle", ingredient="lambda-cyhalothrin")
    assert evaluate_verdict(query, [_sample_row()], [], cov).reason == "pest_not_listed"
    query = VerdictQuery(crop="soybean", pest="girdle beetle", ingredient="other")
    assert evaluate_verdict(query, [_sample_row()], [], cov).reason == "no_row"


def test_no_per_acre_number_without_a_unit() -> None:
    res = compute_dose(dose_text="15 g a.i./ha", ai_g_per_ha=15, percent=4.9, dose_product_per_ha=300, dose_product_unit=None)
    assert res.product_per_acre_approx is None and res.unit is None
