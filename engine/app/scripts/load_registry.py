# Task: clear "No verified pesticide label data is loaded" for all remaining crops

The message still appears in the live app. Earlier work may be partly done, so find where it stopped before changing anything.

## 1. Report the current state (read-only)
- Production database: active `use` source, `registry_row` counts per crop, `crop_coverage` rows.
- Repo: does `use_all_crops_draft.csv` or a review sheet exist, and which rows have `verified_by` filled by me?
- Deployment: do the live engine (Render) and web app (Vercel) run the latest commit?
- A table of every Ask dropdown crop: no draft / drafted / verified / loaded / live.

## 2. Finish each crop from where it stopped
- **No draft:** extract from the three official CIB&RC MUP PDFs with `engine/app/scripts/extract_mup_draft.py`. Check for missed or skipped rows, crops sharing a cell, and doses not printed per hectare (keep those only in `dose_text`).
- **Drafted:** give me a review sheet per crop (PDF, page, product, pest, dose and waiting period as printed, flags). Then stop and wait.
- **Verified:** load it (step 3).
- **Loaded but not live:** find out why (query, coverage or deployment) and fix that.
- **No rows in any PDF:** leave it "not verified" and list it for me.

## 3. Loading
- One cumulative CSV: soybean, onion and every verified crop. `--activate` replaces the previous source.
- `(page, row_no, pest)` must be unique across the file.
- Test database first, and compare per-crop counts. `--complete-crops` lists only fully verified crops.
- Show me the production command and wait for my approval.

## Rules
- Never invent doses, waiting periods or products, or copy them between crops.
- Never fill `verified_by` or `verified_at` yourself.
- Do not change the verdict logic or hide this message to make the error go away.

## Done when
Each loaded crop returns a verified answer in the live app for a product and pest from its reviewed rows. Show the actual responses, and list the crops still uncovered with the reason."""CLI loader for verified CIB&RC registry CSV files into PostgreSQL.

Refuses to load if the provided SHA-256 does not match the actual file hash.
Never sets verified_at unless verified_by is present in the CSV row.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import os
import sys
from pathlib import Path

import psycopg

from app.matching.matcher import canonical_ingredient

REPO_ROOT = Path(__file__).resolve().parents[3]


def _load_dotenv_if_needed() -> None:
    if os.environ.get("DATABASE_URL"):
        return
    for env_path in (REPO_ROOT / ".env", Path(".env")):
        if not env_path.exists():
            continue
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())
        break


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


REQUIRED = ("page", "row_no", "crop", "pest", "ingredient", "formulation", "dose_text")


def read_rows(csv_path: Path, *, activate: bool) -> list[dict[str, str]]:
    # utf-8-sig also accepts CSVs saved by Excel with a byte order mark.
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError("CSV has no data rows")
    needed = REQUIRED + (("verified_by", "verified_at") if activate else ())
    for line, row in enumerate(rows, start=2):
        missing = [k for k in needed if not (row.get(k) or "").strip()]
        if missing:
            raise ValueError(f"CSV record {line}: missing {', '.join(missing)}")
    return rows


def load_use_csv(
    conn: psycopg.Connection,
    csv_path: Path,
    *,
    as_on: str,
    url: str,
    expected_sha256: str,
    activate: bool,
    complete_crops: list[str] | None = None,
) -> int:
    actual_sha = sha256_file(csv_path)
    if actual_sha.lower() != expected_sha256.lower():
        raise ValueError(
            f"SHA-256 mismatch: expected {expected_sha256}, got {actual_sha}"
        )

    rows = read_rows(csv_path, activate=activate)

    inserted = 0
    with conn.cursor() as cur:
        if activate:
            cur.execute(
                "update registry_source set active = false where list_kind = 'use' and active = true"
            )
        cur.execute(
            """
            insert into registry_source (list_kind, as_on, file_sha256, url, active)
            values ('use', %s, %s, %s, %s)
            on conflict (list_kind, file_sha256)
            do update set active = registry_source.active or excluded.active
            returning id
            """,
            (as_on, actual_sha, url, activate),
        )
        source_id = cur.fetchone()[0]

        for row in rows:
            verified_by = (row.get("verified_by") or "").strip() or None
            verified_at = (row.get("verified_at") or "").strip() or None
            if not verified_by:
                verified_at = None
            wait_raw = (row.get("wait_days") or "").strip()
            wait_days = int(wait_raw) if wait_raw != "" else None
            cur.execute(
                """
                insert into registry_row (
                    source_id, page, row_no, crop, pest, ingredient, formulation,
                    percent, dose_ai_g_per_ha, dose_product_per_ha, dose_product_unit,
                    dose_text, wait_days, verified_by, verified_at
                )
                values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                on conflict (source_id, page, row_no, pest) do nothing
                """,
                (
                    source_id,
                    int(row["page"]),
                    int(row["row_no"]),
                    row["crop"].strip().lower(),
                    row["pest"].strip().lower(),
                    canonical_ingredient(row["ingredient"]),
                    row["formulation"].strip(),
                    float(row["percent"]) if row.get("percent") else None,
                    float(row["dose_ai_g_per_ha"])
                    if row.get("dose_ai_g_per_ha")
                    else None,
                    float(row["dose_product_per_ha"])
                    if row.get("dose_product_per_ha")
                    else None,
                    (row.get("dose_product_unit") or "").strip() or None,
                    row["dose_text"].strip(),
                    wait_days,
                    verified_by,
                    verified_at,
                ),
            )
            inserted += cur.rowcount

        for crop_name in complete_crops or []:
            c = crop_name.strip().lower()
            if c:
                cur.execute(
                    """
                    insert into crop_coverage (source_id, crop, complete)
                    values (%s, %s, true)
                    on conflict (source_id, crop) do update set complete = true
                    """,
                    (source_id, c),
                )
    conn.commit()
    return inserted


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Load verified registry CSV into PostgreSQL"
    )
    parser.add_argument("csv_path", type=Path)
    parser.add_argument("--as-on", required=True, help="YYYY-MM-DD")
    parser.add_argument("--url", required=True, help="Source URL")
    parser.add_argument("--sha256", required=True, help="Expected 64-char SHA-256 hex")
    parser.add_argument("--activate", action="store_true")
    parser.add_argument(
        "--complete-crops",
        default="",
        help="Comma-separated list of crops explicitly verified as complete (e.g. soybean,onion)",
    )
    args = parser.parse_args()

    _load_dotenv_if_needed()
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1

    complete_crops = [
        c.strip().lower() for c in args.complete_crops.split(",") if c.strip()
    ]
    with psycopg.connect(db_url) as conn:
        count = load_use_csv(
            conn,
            args.csv_path,
            as_on=args.as_on,
            url=args.url,
            expected_sha256=args.sha256,
            activate=args.activate,
            complete_crops=complete_crops,
        )
    print(f"Loaded {count} registry_row records.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
