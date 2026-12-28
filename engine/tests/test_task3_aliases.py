"""Tests for Task 3: load_aliases.py CSV parsing and canonicalization."""

from __future__ import annotations

from pathlib import Path

from app.scripts.load_aliases import REPO_ROOT, read_aliases_csv


def test_read_approved_aliases_csv_uses_canonical_chlorpyrifos() -> None:
    csv_path: Path = REPO_ROOT / "data" / "registry" / "brand_aliases_approved.csv"
    entries = read_aliases_csv(csv_path)
    by_alias = {(a, lang): ing for a, lang, ing, _, _ in entries}
    assert by_alias[("chlorpyriphos", "en")] == "chlorpyrifos"
    assert by_alias[("paraquat", "en")] == "paraquat dichloride"
    assert by_alias[("पॅराक्वाट", "mr")] == "paraquat dichloride"
    assert by_alias[("coragen", "en")] == "chlorantraniliprole"
