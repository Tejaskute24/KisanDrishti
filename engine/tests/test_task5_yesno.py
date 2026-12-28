"""TDD tests for Task 5: multilingual yes/no replies."""

from __future__ import annotations

from app.main import _parse_yes_no


def test_parse_yes_variants() -> None:
    for word in ("yes", "YES!", "हो", "होय.", "हां", " हाँ "):
        assert _parse_yes_no(word) == "yes", f"Expected yes for {word!r}"


def test_parse_no_variants() -> None:
    for word in ("no", "No?", "नाही", "नहीं!"):
        assert _parse_yes_no(word) == "no", f"Expected no for {word!r}"


def test_parse_unrelated_word_returns_none() -> None:
    for word in ("maybe", "soybean", ""):
        assert _parse_yes_no(word) is None
