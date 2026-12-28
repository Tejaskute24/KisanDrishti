"""CLI loader for data/registry/bulletins.csv into PostgreSQL.

Preserves original issued_on and valid_to dates unchanged.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import pathlib
import sys

import psycopg


def read_database_url(root: pathlib.Path) -> str:
    env_val = os.environ.get("DATABASE_URL")
    if env_val:
        return env_val
    env_path = root / ".env"
    if env_path.is_file():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and line.startswith("DATABASE_URL="):
                return line.split("=", 1)[1].strip()
    return ""


def load_bulletins(
    conn: psycopg.Connection, csv_path: pathlib.Path, *, default_source: str = "MPKV"
) -> int:
    inserted = 0
    with conn.cursor() as cur:
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                source = (row.get("source") or default_source).strip()
                district = (row.get("district") or "").strip()
                kind = (row.get("kind") or "").strip()
                issued_on = (row.get("issue_date") or "").strip()
                valid_to = (row.get("valid_to") or "").strip() or None
                url = (row.get("url") or "").strip()
                crop = (row.get("crop") or "").strip() or None
                body_text = (row.get("body") or "").strip()
                body_json = json.dumps({"en": body_text})

                cur.execute(
                    """
                    insert into bulletin (kind, source, district, crop, pest, body, url, issued_on, valid_to, is_sample)
                    values (%s, %s, %s, %s, null, %s::jsonb, %s, %s, %s, false)
                    on conflict (source, district, kind, issued_on, url, crop, pest) do nothing
                    """,
                    (kind, source, district, crop, body_json, url, issued_on, valid_to),
                )
                inserted += cur.rowcount
    conn.commit()
    return inserted


def main() -> int:
    root = pathlib.Path(__file__).resolve().parents[3]
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--csv", type=pathlib.Path, default=root / "data" / "registry" / "bulletins.csv"
    )
    parser.add_argument("--source", default="MPKV")
    args = parser.parse_args()

    db_url = read_database_url(root)
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1

    with psycopg.connect(db_url) as conn:
        count = load_bulletins(conn, args.csv, default_source=args.source)
    print(f"Loaded {count} bulletin rows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
