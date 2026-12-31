"""Registry ingredient names must match what a farmer says, and a spoken crop must count."""

from __future__ import annotations

import csv
import re
from pathlib import Path

import pytest

from app.matching.matcher import canonical_ingredient, extract_crops

USE_CSV = Path(__file__).resolve().parents[2] / "data" / "registry" / "use_soybean_onion_fixed.csv"


def _rows() -> list[dict[str, str]]:
    with USE_CSV.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


@pytest.mark.parametrize(
    ("printed", "expected"),
    [
        ("Lambda-cyhalothrin CS", "lambda-cyhalothrin"),
        ("Pendimethalin CS", "pendimethalin"),
        ("Boscalid +PyraclostrobinWG", "boscalid + pyraclostrobin"),
        ("Carboxin+ ThiramWS", "carboxin + thiram"),
        ("Tebuconazole+SulphurWG", "tebuconazole + sulphur"),
        ("Metamifop + Imazethapyr + Imazamox W/W", "metamifop + imazethapyr + imazamox"),
        ("Quizalofop-ethyl", "quizalofop ethyl"),
        ("Quizalofop –p-tefuryl", "quizalofop-p-tefuryl"),
        ("Propiconazole + Difenconazole", "propiconazole + difenoconazole"),
        ("Trifloxystrobin +Thiophanate Methyl +Thaimethoxam", "trifloxystrobin + thiophanate methyl + thiamethoxam"),
    ],
)
def test_printed_names_become_plain_ingredient_names(printed: str, expected: str) -> None:
    assert canonical_ingredient(printed) == expected


def test_no_registry_name_carries_a_formulation_code() -> None:
    bad = [r["ingredient"] for r in _rows() if re.search(r"(\s(CS|EC|SC|WG|WP|WS|SL|ZC)$)|(W/W)|([a-z](WG|WS)\b)", r["ingredient"])]
    assert bad == []


def test_soybean_lambda_cyhalothrin_row_is_findable_with_31_days() -> None:
    hits = [r for r in _rows() if r["crop"] == "soybean" and canonical_ingredient(r["ingredient"]) == "lambda-cyhalothrin"]
    assert [r["wait_days"] for r in hits] == ["31"]


@pytest.mark.parametrize(
    ("text", "crops"),
    [
        ("lambda-cyhalothrin on soybean", ["soybean"]),
        ("सोयाबीनवर लॅम्ब्डा सायहॅलोथ्रिन मारू का?", ["soybean"]),
        ("कांद्यावर कोराजन चालेल का", ["onion"]),
        ("प्याज पर क्या डालूं", ["onion"]),
        ("कापसावर फवारणी", ["cotton"]),
        ("soybean and onion", ["soybean", "onion"]),
        ("paraquat", []),
        ("भारतात बंदी आहे का", []),
    ],
)
def test_crop_named_in_the_question(text: str, crops: list[str]) -> None:
    assert extract_crops(text) == crops
