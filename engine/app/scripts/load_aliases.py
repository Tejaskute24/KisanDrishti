"""CLI loader for approved brand_aliases CSV into PostgreSQL brand_map.

Safe to re-run: upserts rows from the CSV and removes rows whose checked_by
matches the CSV when they are no longer present in the CSV.
"""

from __future__ import annotations

import argparse
import csv
import os
import sys
from pathlib import Path

import psycopg

from app.matching.matcher import canonical_ingredient

REPO_ROOT = Path(__file__).resolve().parents[3]


def _load_dotenv_if_needed() -> None:
    if os.environ.get("DATABASE_URL"):
        return
    for candidate in (REPO_ROOT / ".env", Path(".env")):
        if not candidate.exists():
            continue
        for line in candidate.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())
        break


def read_aliases_csv(csv_path: Path) -> list[tuple[str, str, str, str | None, str]]:
    """Return list of (alias, lang, canonical_ingredient, formulation, checked_by)."""
    out: list[tuple[str, str, str, str | None, str]] = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        for line, row in enumerate(csv.DictReader(f), start=2):
            alias = (row.get("alias") or "").strip().lower()
            lang = (row.get("lang") or "").strip().lower()
            ing_raw = (row.get("ingredient") or "").strip()
            form = (row.get("formulation") or "").strip() or None
            checked_by = (row.get("checked_by") or "").strip()
            if not alias or not lang or not ing_raw or not checked_by:
                raise ValueError(
                    f"Alias CSV row {line}: alias, lang, ingredient, checked_by required"
                )
            if lang not in ("mr", "hi", "en"):
                raise ValueError(f"Alias CSV row {line}: invalid lang '{lang}'")
            out.append((alias, lang, canonical_ingredient(ing_raw), form, checked_by))
    return out


def load_aliases(conn: psycopg.Connection, csv_path: Path) -> tuple[int, int]:
    """Upsert aliases from CSV and delete stale rows matching CSV checked_by values."""
    entries = read_aliases_csv(csv_path)
    keep_keys = {(alias, lang, ing) for alias, lang, ing, _, _ in entries}
    managed_checked_by = {checked_by for _, _, _, _, checked_by in entries}
    upserted = 0
    deleted = 0
    with conn.cursor() as cur:
        cur.execute("select alias, lang, ingredient, checked_by from brand_map")
        for (
            existing_alias,
            existing_lang,
            existing_ing,
            existing_checked_by,
        ) in cur.fetchall():
            if (
                existing_checked_by in managed_checked_by
                and (existing_alias, existing_lang, existing_ing) not in keep_keys
            ):
                cur.execute(
                    "delete from brand_map where alias = %s and lang = %s and ingredient = %s",
                    (existing_alias, existing_lang, existing_ing),
                )
                deleted += cur.rowcount

        for alias, lang, ing, form, checked_by in entries:
            cur.execute(
                """
                insert into brand_map (alias, lang, ingredient, formulation, checked_by)
                values (%s, %s, %s, %s, %s)
                on conflict (alias, lang, ingredient)
                do update set formulation = excluded.formulation, checked_by = excluded.checked_by
                """,
                (alias, lang, ing, form, checked_by),
            )
            upserted += cur.rowcount
    conn.commit()
    return upserted, deleted


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Load approved brand aliases CSV into brand_map"
    )
    parser.add_argument(
        "--csv",
        type=Path,
        default=REPO_ROOT / "data" / "registry" / "brand_aliases_approved.csv",
    )
    args = parser.parse_args()

    _load_dotenv_if_needed()
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1

    with psycopg.connect(db_url) as conn:
        upserted, deleted = load_aliases(conn, args.csv)
    print(f"Upserted {upserted} brand_map rows (removed {deleted} stale rows).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
