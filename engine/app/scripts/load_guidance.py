"""CLI loader for data/guidance/fertiliser.csv.

A row is shown to farmers only after a person has checked it against the source
page and written their name in verified_by.
"""

from __future__ import annotations

import argparse
import csv
import pathlib
import sys

import psycopg

from app.scripts.load_bulletins import read_database_url


def load_guidance(conn: psycopg.Connection, csv_path: pathlib.Path) -> tuple[int, int]:
    """Replace the table with the file. Returns (rows, verified rows)."""
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    verified = 0
    with conn.cursor() as cur:
        cur.execute("delete from guidance")
        for row in rows:
            checked = bool((row.get("verified_by") or "").strip())
            verified += checked
            cur.execute(
                """
                insert into guidance
                  (crop, input_kind, name, qty_per_acre, unit, source_name, page, url, verified_at)
                values (%s, %s, %s, %s, %s, %s, %s, %s, case when %s then now() end)
                """,
                (
                    row["crop"], row["input_kind"], row["name"], row["qty_per_acre"],
                    row["unit"], row["source_name"], row["page"], row["url"], checked,
                ),
            )
    conn.commit()
    return len(rows), verified


def main() -> int:
    root = pathlib.Path(__file__).resolve().parents[3]
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--csv", type=pathlib.Path, default=root / "data" / "guidance" / "fertiliser.csv"
    )
    args = parser.parse_args()
    db_url = read_database_url(root)
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1
    with psycopg.connect(db_url) as conn:
        rows, verified = load_guidance(conn, args.csv)
    print(f"Loaded {rows} guidance rows, {verified} verified and visible.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
