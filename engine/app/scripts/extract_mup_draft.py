"""Extract draft CIB&RC MUP rows for the remaining 34 crops into a CSV for human review.

Never populates verified_by or verified_at: a human reviewer must check every
row against the official PDF before loading into PostgreSQL.
"""

from __future__ import annotations

import csv
import re
import sys
from pathlib import Path

import fitz

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT / "engine"))

from app.matching.matcher import _CROP_STEMS  # noqa: E402

DATA_DIR = REPO_ROOT / "data" / "registry"
OUT_CSV = DATA_DIR / "use_all_crops_draft.csv"

PDF_SOURCES = [
    ("MUP (insecticide)  30.09.2026.pdf", "MUP insecticides 30.09.2026"),
    ("Fungicide MUP  as on 30.09.2026.pdf", "MUP fungicides 30.09.2026"),
    ("4. Herbicides MUP as on 30.09.2026.pdf", "MUP herbicides 30.09.2026"),
]

TARGET_CROPS = sorted(set(_CROP_STEMS.keys()) - {"soybean", "onion"})

COLUMNS = [
    "page",
    "row_no",
    "crop",
    "pest",
    "ingredient",
    "formulation",
    "percent",
    "dose_ai_g_per_ha",
    "dose_product_per_ha",
    "dose_product_unit",
    "dose_text",
    "wait_days",
    "verified_by",
    "verified_at",
    "source_doc",
]

_HEADER_SKIP = re.compile(
    r"^(?:crop|name of|s\.?\s*no|sl\.?\s*no|insecticide|fungicide|herbicide|major uses)",
    re.I,
)
_FORMULATION_SPLIT = re.compile(
    r"\s+\d+(?:\.\d+)?\s*(?:%|g/l|g/kg|w/w|w/v)?\b",
    re.I,
)


def _clean(val: str | None) -> str:
    if not val:
        return ""
    return " ".join(str(val).replace("\n", " ").split())


def _match_crop(raw_crop: str) -> str | None:
    low = raw_crop.lower().strip()
    if not low or _HEADER_SKIP.match(low):
        return None
    for word in re.split(r"[\s,.?!;:()\[\]\"'/+-]+", low):
        if not word:
            continue
        for crop in TARGET_CROPS:
            if word.startswith(_CROP_STEMS[crop]):
                return crop
    return None


def _is_product_header(cells: list[str]) -> bool:
    if not cells[0]:
        return False
    if _HEADER_SKIP.match(cells[0]):
        return False
    non_empty_rest = sum(1 for c in cells[1:] if c)
    if non_empty_rest != 0:
        return False
    # Product headers typically include a percentage/code or formulation token.
    return bool(re.search(r"(?:%|\bg/l\b|\bEC\b|\bSC\b|\bSP\b|\bWP\b|\bWG\b|\bWS\b|\bSL\b|\bCG\b|\bCS\b|\bDP\b|\bGR\b|\bZC\b|\bEW\b|\bSE\b|\bOD\b|\bFS\b|\bSG\b|\bDF\b)", cells[0]))


def _split_ingredient(product_header: str) -> str:
    parts = [p.strip() for p in product_header.split("+")]
    names = []
    for p in parts:
        base = _FORMULATION_SPLIT.split(p, maxsplit=1)[0].strip()
        if base:
            names.append(base)
    return " + ".join(names) if names else product_header


def _parse_single_number(raw: str) -> str:
    cleaned = raw.replace(",", "").strip()
    if re.fullmatch(r"\d+(?:\.\d+)?", cleaned):
        return cleaned
    return ""


def _parse_wait_days(raw: str) -> str:
    cleaned = raw.strip()
    m = re.fullmatch(r"(\d{1,3})", cleaned)
    return str(int(m.group(1))) if m else ""


def extract_all() -> tuple[int, dict[str, int]]:
    rows: list[dict[str, str | int]] = []
    crop_counts: dict[str, int] = {}
    row_no = 0

    for filename, source_doc in PDF_SOURCES:
        pdf_path = DATA_DIR / filename
        if not pdf_path.exists():
            print(f"SKIP missing PDF: {pdf_path}")
            continue

        doc = fitz.open(pdf_path)
        current_product = ""
        current_crop = ""

        for page_idx in range(len(doc)):
            page = doc[page_idx]
            try:
                tables = page.find_tables()
            except Exception as exc:  # pragma: no cover
                print(f"WARN {filename} p.{page_idx + 1}: {exc}")
                continue

            for table in tables.tables:
                for raw_row in table.extract():
                    if not raw_row or len(raw_row) < 4:
                        continue
                    cells = [_clean(c) for c in raw_row]

                    if _is_product_header(cells):
                        current_product = cells[0]
                        current_crop = ""
                        continue

                    if not current_product:
                        continue

                    # Skip repeated table headers
                    if _HEADER_SKIP.match(cells[0]) or cells[1].lower().startswith("common name of"):
                        continue

                    if cells[0]:
                        matched = _match_crop(cells[0])
                        current_crop = matched if matched else ""

                    if not current_crop:
                        continue

                    pest = cells[1] if len(cells) > 1 else ""
                    if not pest:
                        continue

                    # Column layout in CIB&RC MUP PDFs is typically:
                    # [crop, pest, (optional spacer), ai_ha, form_ha, water, wait]
                    tail = cells[2:]
                    if len(tail) >= 5 and not tail[0]:
                        tail = tail[1:]
                    ai_raw = tail[0] if len(tail) > 0 else ""
                    form_raw = tail[1] if len(tail) > 1 else ""
                    water_raw = tail[2] if len(tail) > 2 else ""
                    wait_raw = tail[3] if len(tail) > 3 else ""

                    wait_days = _parse_wait_days(wait_raw)
                    ingredient = _split_ingredient(current_product)

                    dose_text = (
                        f"Crop: {current_crop}. Target: {pest}. "
                        f"Product: {current_product}. "
                        f"a.i./ha as printed: {ai_raw or '-'}. "
                        f"Formulation/ha as printed: {form_raw or '-'}. "
                        f"Water/dilution: {water_raw or '-'}. "
                        f"Waiting period: {wait_raw or '-'}."
                    )

                    row_no += 1
                    crop_counts[current_crop] = crop_counts.get(current_crop, 0) + 1
                    rows.append(
                        {
                            "page": page_idx + 1,
                            "row_no": row_no,
                            "crop": current_crop,
                            "pest": pest,
                            "ingredient": ingredient,
                            "formulation": current_product,
                            "percent": "",
                            "dose_ai_g_per_ha": _parse_single_number(ai_raw),
                            "dose_product_per_ha": _parse_single_number(form_raw),
                            "dose_product_unit": "",
                            "dose_text": dose_text,
                            "wait_days": wait_days,
                            "verified_by": "",
                            "verified_at": "",
                            "source_doc": source_doc,
                        }
                    )

    with OUT_CSV.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)

    return len(rows), crop_counts


if __name__ == "__main__":
    total, counts = extract_all()
    print(f"Wrote {total} draft rows to {OUT_CSV}")
    print(f"Crops covered: {len(counts)} / {len(TARGET_CROPS)}")
    for crop in sorted(counts):
        print(f"  {crop}: {counts[crop]}")
    missing = sorted(set(TARGET_CROPS) - set(counts))
    if missing:
        print(f"Not found in tables: {', '.join(missing)}")
