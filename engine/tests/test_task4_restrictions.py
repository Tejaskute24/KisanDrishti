"""Tests for Task 4: crop-specific restriction mapping and combined hash."""

from __future__ import annotations

from pathlib import Path

from app.scripts.load_bans_and_contacts import (
    REPO_ROOT,
    combined_sha256,
    normalize_crop,
    read_restricted_crops,
)


def test_crop_synonyms_jowar_and_bhindi() -> None:
    assert normalize_crop("Jowar") == "sorghum"
    assert normalize_crop("Bhindi") == "okra"
    assert normalize_crop("Potato") == "potato"


def test_restricted_crops_csv_covers_all_six_ingredients() -> None:
    rc_path: Path = REPO_ROOT / "data" / "registry" / "restricted_crops.csv"
    mapping = read_restricted_crops(rc_path)
    assert mapping["oxyfluorfen"] == ["potato", "groundnut"]
    assert "onion" not in mapping["oxyfluorfen"]
    assert "citrus" in mapping["chlorpyrifos"]
    assert "soybean" in mapping["malathion"]
    assert "grape" in mapping["malathion"]
    assert "okra" in mapping["malathion"]
    assert "sorghum" in mapping["mancozeb"]
    assert mapping["dazomet"] == ["tea"]
    assert "jute" in mapping["quinalphos"]


def test_combined_sha256_is_64_hex_chars() -> None:
    bans = REPO_ROOT / "data" / "registry" / "banned_restricted.csv"
    rc = REPO_ROOT / "data" / "registry" / "restricted_crops.csv"
    h = combined_sha256(bans, rc)
    assert len(h) == 64
