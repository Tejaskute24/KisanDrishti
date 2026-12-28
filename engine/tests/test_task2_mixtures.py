"""TDD tests for Task 2: longest-first mixture matching."""

from __future__ import annotations

from app.matching.matcher import BrandAlias, extract_products_from_text


def test_mixture_matches_as_one_product_not_parts() -> None:
    known = [
        "azoxystrobin",
        "mancozeb",
        "azoxystrobin + mancozeb",
        "thiophanate methyl",
        "thiamethoxam",
        "mancozeb + thiophanate methyl + thiamethoxam",
    ]
    for query in (
        "azoxystrobin + mancozeb",
        "azoxystrobin+mancozeb",
        "azoxystrobin +mancozeb",
    ):
        res = extract_products_from_text(query, [], known, lang="en")
        assert len(res) == 1
        assert res[0].ingredient == "azoxystrobin + mancozeb"

    res3 = extract_products_from_text(
        "mancozeb + thiophanate methyl + thiamethoxam", [], known, lang="en"
    )
    assert len(res3) == 1
    assert res3[0].ingredient == "mancozeb + thiophanate methyl + thiamethoxam"


def test_two_separate_products_still_give_two_candidates() -> None:
    aliases = [
        BrandAlias(alias="paraquat", lang="en", ingredient="paraquat dichloride")
    ]
    known = ["paraquat dichloride", "chlorantraniliprole"]
    res = extract_products_from_text(
        "paraquat and chlorantraniliprole", aliases, known, lang="en"
    )
    assert len(res) == 2
    assert {c.ingredient for c in res} == {"paraquat dichloride", "chlorantraniliprole"}
