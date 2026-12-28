"""Tests for Task 6: clean pest list splitting."""

from __future__ import annotations

from app.rules.verdict import split_pests


def test_split_pests_strips_prefixes_ampersands_and_unmatched_brackets() -> None:
    assert split_pests("Pest: Stem fly, semilooper)") == ["stem fly", "semilooper"]
    assert split_pests("Thrips & white fly") == ["thrips", "white fly"]
    assert split_pests("Leaf spots (Alternaria,") == ["leaf spots alternaria"]
    for pest in split_pests("Pest: A, (B, & C)"):
        assert not pest.startswith("&")
        assert not pest.startswith("pest:")
        assert pest.count("(") == pest.count(")")
