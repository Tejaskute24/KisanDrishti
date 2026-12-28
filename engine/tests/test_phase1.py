"""Phase 1 regression tests for matching, sentence extraction, mixtures, and pest lists."""

from __future__ import annotations

from datetime import date

from app.matching.matcher import BrandAlias, extract_products_from_text, match_product
from app.rules.verdict import (
    BanRuleRecord,
    CoverageInfo,
    RegistryRowRecord,
    VerdictQuery,
    evaluate_verdict,
    split_pests,
)

TODAY = date(2026, 12, 28)


def _row(
    *,
    id: int = 1,
    crop: str = "soybean",
    pest: str = "stem fly, semilooper",
    ingredient: str = "chlorantraniliprole",
    formulation: str = "Chlorantraniliprole 18.5% SC",
    wait_days: int | None = 22,
) -> RegistryRowRecord:
    return RegistryRowRecord(
        id=id,
        source_id=2,
        source_list="CIB&RC use",
        source_as_on=date(2026, 9, 30),
        page=38,
        row_no=id,
        crop=crop,
        pest=pest,
        ingredient=ingredient,
        formulation=formulation,
        percent=18.5,
        dose_ai_g_per_ha=30,
        dose_product_per_ha=150,
        dose_product_unit="ml",
        dose_text="30 g a.i./ha",
        wait_days=wait_days,
        verified_at=TODAY,
    )


def _ban(
    *,
    id: int = 1,
    ingredient: str = "paraquat dichloride",
    crop: str | None = None,
    status: str = "banned",
    verified_at: object | None = TODAY,
    notification_ref: str | None = "S.O. 123(E)",
) -> BanRuleRecord:
    return BanRuleRecord(
        id=id,
        source_id=1,
        source_list="CIB&RC banned",
        source_as_on=date(2026, 10, 31),
        ingredient=ingredient,
        crop=crop,
        status=status,  # type: ignore[arg-type]
        notification_ref=notification_ref,
        effective_on=None,
        note="test ban note",
        page=1,
        verified_at=verified_at,
    )


def test_split_pests_normalizes_comma_and_and_lists() -> None:
    assert split_pests("Stem fly, semilooper") == ["stem fly", "semilooper"]
    assert split_pests("Purple blotch and Downey Mildew") == [
        "purple blotch",
        "downey mildew",
    ]
    assert split_pests("Thrips") == ["thrips"]


def test_verdict_matches_individual_pest_inside_list() -> None:
    rows = [_row(pest="stem fly, semilooper", ingredient="chlorantraniliprole")]
    res = evaluate_verdict(
        VerdictQuery(crop="soybean", pest="stem fly", ingredient="chlorantraniliprole"),
        rows,
        [],
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            use_source_as_on=date(2026, 9, 30),
        ),
    )
    assert res.status == "registered"
    assert res.wait_days == 22


def test_verdict_checks_every_component_of_mixture_against_bans() -> None:
    # A mixture containing a banned component must return BANNED
    bans = [_ban(ingredient="paraquat dichloride", status="banned")]
    res = evaluate_verdict(
        VerdictQuery(
            crop="soybean", pest="weeds", ingredient="glyphosate + paraquat dichloride"
        ),
        [],
        bans,
        CoverageInfo(
            crop_complete=True,
            ban_list_complete=True,
            ban_source_as_on=date(2026, 10, 31),
        ),
    )
    assert res.status == "banned"


def test_verdict_crop_specific_restriction_does_not_block_other_crop() -> None:
    bans = [_ban(ingredient="oxyfluorfen", crop="potato", status="restricted")]
    cov = CoverageInfo(
        crop_complete=True, ban_list_complete=True, use_source_as_on=date(2026, 9, 30)
    )
    rows = [
        _row(
            crop="onion",
            pest="weeds",
            ingredient="oxyfluorfen",
            formulation="Oxyfluorfen 23.5% EC",
        )
    ]

    on_potato = evaluate_verdict(
        VerdictQuery(crop="potato", pest="weeds", ingredient="oxyfluorfen"),
        rows,
        bans,
        cov,
    )
    on_onion = evaluate_verdict(
        VerdictQuery(crop="onion", pest="weeds", ingredient="oxyfluorfen"),
        rows,
        bans,
        cov,
    )

    assert on_potato.status == "restricted"
    assert on_onion.status == "registered"


def test_extract_products_from_english_and_marathi_sentences() -> None:
    aliases = [
        BrandAlias(alias="paraquat", lang="en", ingredient="paraquat dichloride"),
        BrandAlias(alias="पॅराक्वाट", lang="mr", ingredient="paraquat dichloride"),
    ]
    known = ["paraquat dichloride", "chlorantraniliprole"]

    c1 = extract_products_from_text(
        "is paraquat safe to spray on soybean", aliases, known, lang="en"
    )
    assert len(c1) == 1
    assert c1[0].ingredient == "paraquat dichloride"

    c2 = extract_products_from_text(
        "पॅराक्वाट फवारणीसाठी वापरता येते का?", aliases, known, lang="mr"
    )
    assert len(c2) == 1
    assert c2[0].ingredient == "paraquat dichloride"


def test_extract_two_products_detected_for_tank_mix_notice() -> None:
    aliases = [
        BrandAlias(alias="paraquat", lang="en", ingredient="paraquat dichloride")
    ]
    known = ["paraquat dichloride", "chlorantraniliprole"]

    found = extract_products_from_text(
        "can I mix paraquat and chlorantraniliprole", aliases, known, lang="en"
    )
    assert len(found) == 2
    assert {c.ingredient for c in found} == {
        "paraquat dichloride",
        "chlorantraniliprole",
    }


def test_gibberish_returns_no_candidates() -> None:
    c = match_product("zxqvbnm123", [], ["paraquat dichloride", "chlorantraniliprole"])
    assert c == []
