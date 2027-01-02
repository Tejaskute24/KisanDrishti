from __future__ import annotations

import csv
from pathlib import Path

import pytest

from app.scripts.build_use_release import BASE_COLUMNS, build_release
from app.scripts.review_rows import apply_decision, load_review_csv, save_review_csv


def _write_csv(path: Path, cols: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=cols)
        writer.writeheader()
        writer.writerows(rows)


def test_review_rows_accept_reject_edit(tmp_path: Path) -> None:
    csv_path = tmp_path / "tur_review.csv"
    cols = ["flags", *BASE_COLUMNS]
    row = {c: "" for c in cols}
    row.update({"page": "1", "row_no": "1", "crop": "tur", "pest": "Pod borer"})
    _write_csv(csv_path, cols, [row])

    loaded_cols, rows = load_review_csv(csv_path)
    with pytest.raises(ValueError):
        apply_decision(rows[0], "accept", reviewer="  ")

    apply_decision(rows[0], "edit", reviewer="tejas", edits={"wait_days": "14"})
    assert rows[0]["wait_days"] == "14"

    apply_decision(rows[0], "accept", reviewer="tejas", timestamp="2027-01-02T00:00:00+00:00")
    assert rows[0]["verified_by"] == "tejas"
    assert rows[0]["verified_at"] == "2027-01-02T00:00:00+00:00"
    assert rows[0]["review_status"] == "accepted"

    save_review_csv(csv_path, loaded_cols, rows)
    _, reloaded = load_review_csv(csv_path)
    assert reloaded[0]["review_status"] == "accepted"

    apply_decision(reloaded[0], "reject", reviewer="tejas")
    assert reloaded[0]["verified_by"] == ""
    assert reloaded[0]["verified_at"] == ""
    assert reloaded[0]["review_status"] == "rejected"


def test_build_use_release_filters_and_deduplicates(tmp_path: Path) -> None:
    base = tmp_path / "base.csv"
    rev = tmp_path / "tur_review.csv"
    out = tmp_path / "release.csv"

    base_row = {c: "" for c in BASE_COLUMNS}
    base_row.update(
        {
            "page": "1",
            "row_no": "1",
            "crop": "soybean",
            "pest": "Thrips",
            "verified_by": "human",
            "verified_at": "2026-12-28T00:00:00+00:00",
        }
    )
    _write_csv(base, BASE_COLUMNS, [base_row])

    r1 = {c: "" for c in [*BASE_COLUMNS, "review_status"]}
    r1.update(
        {
            "page": "10",
            "row_no": "2",
            "crop": "tur",
            "pest": "Pod borer",
            "verified_by": "tejas",
            "verified_at": "2027-01-02T00:00:00+00:00",
            "review_status": "accepted",
        }
    )
    r2 = {c: "" for c in [*BASE_COLUMNS, "review_status"]}
    r2.update({"page": "11", "row_no": "3", "crop": "tur", "pest": "Leaf blotch", "review_status": "rejected"})
    _write_csv(rev, [*BASE_COLUMNS, "review_status"], [r1, r2])

    digest, counts, complete = build_release(base, [rev], out, complete_confirmed={"tur"})
    assert len(digest) == 64
    assert counts == {"soybean": 1, "tur": 1}
    assert complete == ["soybean", "tur"]

    # Without confirmation, tur must NOT be in complete_crops
    _, _, complete_unconfirmed = build_release(base, [rev], out, complete_confirmed=set())
    assert complete_unconfirmed == ["soybean"]


def test_build_use_release_fails_on_duplicate_key(tmp_path: Path) -> None:
    base = tmp_path / "base.csv"
    rev = tmp_path / "dup.csv"
    out = tmp_path / "release.csv"

    row = {c: "" for c in BASE_COLUMNS}
    row.update(
        {
            "page": "1",
            "row_no": "1",
            "crop": "soybean",
            "pest": "Thrips",
            "verified_by": "human",
            "verified_at": "2026-12-28T00:00:00+00:00",
        }
    )
    _write_csv(base, BASE_COLUMNS, [row])
    _write_csv(rev, [*BASE_COLUMNS, "review_status"], [{**row, "review_status": "accepted"}])

    with pytest.raises(ValueError, match="Duplicate"):
        build_release(base, [rev], out)
