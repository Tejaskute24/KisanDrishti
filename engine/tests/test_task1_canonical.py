"""TDD tests for Task 1: canonical_ingredient spelling normalization."""

from __future__ import annotations

from app.matching.matcher import canonical_ingredient


def test_canonical_ingredient_chlorpyriphos_to_chlorpyrifos() -> None:
    assert canonical_ingredient("Chlorpyriphos") == "chlorpyrifos"
    assert canonical_ingredient("chlorpyrifos") == "chlorpyrifos"
    assert (
        canonical_ingredient("Fomesafen +Quizalofop ethyl")
        == "fomesafen + quizalofop ethyl"
    )
    assert canonical_ingredient("  a+b  ") == "a + b"
