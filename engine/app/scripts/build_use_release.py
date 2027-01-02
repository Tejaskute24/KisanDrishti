"""Build one cumulative verified 'use' CSV from base soybean/onion + reviewed crop CSVs.

Safety rules:
- Keeps every existing row from the base CSV unchanged.
- Includes review rows ONLY when both verified_by and verified_at are non-empty.
- Never fills verified_by or verified_at itself.
- Fails if any two rows share the same (page, row_no, pest).
- Prints the load_registry command with the real SHA-256; does NOT run it.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
from collections import defaultdict
from pathlib import Path

BASE_COLUMNS = [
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


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_release(
    base_csv: Path,
    review_csvs: list[Path],
    output_csv: Path,
    complete_confirmed: set[str] | None = None,
) -> tuple[str, dict[str, int], list[str]]:
    confirmed = {c.strip().lower() for c in (complete_confirmed or set()) if c.strip()}
    out_rows: list[dict[str, str]] = []
    seen_keys: set[tuple[str, str, str]] = set()
    counts: dict[str, int] = defaultdict(int)
    complete_crops: list[str] = []

    # 1. Keep every base row unchanged.
    with base_csv.open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            clean = {col: (row.get(col) or "") for col in BASE_COLUMNS}
            key = (clean["page"].strip(), clean["row_no"].strip(), clean["pest"].strip())
            if key in seen_keys:
                raise ValueError(f"Duplicate (page, row_no, pest) in base CSV: {key}")
            seen_keys.add(key)
            crop = clean["crop"].strip().lower()
            counts[crop] += 1
            if crop not in complete_crops:
                complete_crops.append(crop)
            out_rows.append(clean)

    # 2. Add only verified rows from review CSVs.
    for rpath in review_csvs:
        with rpath.open("r", encoding="utf-8", newline="") as fh:
            rrows = list(csv.DictReader(fh))
        all_decided = True
        crops_in_file: set[str] = set()
        for row in rrows:
            crop = (row.get("crop") or "").strip().lower()
            if crop:
                crops_in_file.add(crop)
            vby = (row.get("verified_by") or "").strip()
            vat = (row.get("verified_at") or "").strip()
            status = (row.get("review_status") or "").strip().lower()
            is_verified = bool(vby and vat)
            is_rejected = status == "rejected"
            if not is_verified and not is_rejected:
                all_decided = False
            if is_verified:
                clean = {col: (row.get(col) or "") for col in BASE_COLUMNS}
                key = (clean["page"].strip(), clean["row_no"].strip(), clean["pest"].strip())
                if key in seen_keys:
                    raise ValueError(f"Duplicate (page, row_no, pest) across release CSV: {key}")
                seen_keys.add(key)
                counts[crop] += 1
                out_rows.append(clean)
        for crop in sorted(crops_in_file):
            if all_decided and crop in confirmed and crop not in complete_crops:
                complete_crops.append(crop)

    output_csv.parent.mkdir(parents=True, exist_ok=True)
    with output_csv.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=BASE_COLUMNS)
        writer.writeheader()
        writer.writerows(out_rows)

    return sha256_file(output_csv), dict(sorted(counts.items())), sorted(complete_crops)


def main() -> int:
    parser = argparse.ArgumentParser(description="Build cumulative verified use CSV.")
    parser.add_argument(
        "--base",
        type=Path,
        default=Path("../data/registry/use_soybean_onion_fixed.csv"),
        help="Base verified soybean/onion CSV",
    )
    parser.add_argument(
        "--reviews",
        type=Path,
        nargs="*",
        default=[],
        help="Reviewed crop CSV files to include",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("../data/registry/use_release.csv"),
        help="Output cumulative CSV path",
    )
    parser.add_argument(
        "--confirm-complete",
        default="",
        help="Comma-separated crops confirmed to have no missing PDF rows",
    )
    parser.add_argument("--as-on", default="2026-09-30")
    parser.add_argument(
        "--url",
        default="https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides",
    )
    args = parser.parse_args()

    confirmed = {c.strip().lower() for c in args.confirm_complete.split(",") if c.strip()}
    digest, counts, complete_crops = build_release(
        args.base, args.reviews, args.out, complete_confirmed=confirmed
    )
    print(f"Wrote {args.out} (SHA-256: {digest})")
    print("Per-crop row counts:")
    for crop, n in counts.items():
        print(f"  {crop}: {n}")
    complete_arg = ",".join(complete_crops)
    print("\nCommand to load (NOT run automatically):")
    print(
        f"python -m app.scripts.load_registry {args.out} "
        f"--as-on {args.as_on} --url {args.url} --sha256 {digest} "
        f"--activate --complete-crops {complete_arg}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
