"""CLI loader for banned_restricted.csv and kvk_contacts.csv into PostgreSQL."""
from __future__ import annotations

import argparse
import csv
import hashlib
import os
import sys
from pathlib import Path

import psycopg


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_bans(conn: psycopg.Connection, csv_path: Path, *, as_on: str, url: str) -> int:
    digest = sha256_file(csv_path)
    count = 0
    with conn.cursor() as cur:
        cur.execute("update registry_source set active = false where list_kind = 'banned' and active = true")
        cur.execute(
            """
            insert into registry_source (list_kind, as_on, file_sha256, url, active, ban_list_complete)
            values ('banned', %s, %s, %s, true, true)
            on conflict (list_kind, file_sha256)
            do update set active = true, ban_list_complete = true
            returning id
            """,
            (as_on, digest, url),
        )
        source_id = cur.fetchone()[0]
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            for idx, row in enumerate(csv.DictReader(f), start=1):
                raw_status = (row.get("status") or "").lower()
                status = "restricted" if raw_status == "restricted" else "banned"
                cur.execute(
                    """
                    insert into ban_rule (source_id, ingredient, crop, status, notification_ref, note, page, verified_at)
                    values (%s, %s, null, %s, null, %s, %s, now())
                    """,
                    (
                        source_id,
                        row["name"].strip().lower(),
                        status,
                        (row.get("details") or row["status"]).strip(),
                        idx,
                    ),
                )
                count += 1
    conn.commit()
    return count


def load_contacts(conn: psycopg.Connection, csv_path: Path) -> int:
    count = 0
    with conn.cursor() as cur:
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                cur.execute(
                    """
                    insert into help_contact (district, name, phone, source_url)
                    values (%s, %s, %s, %s)
                    """,
                    (
                        row["district"].strip(),
                        row["kvk_name"].strip(),
                        row["phone"].strip(),
                        row["source_url"].strip(),
                    ),
                )
                count += 1
    conn.commit()
    return count


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bans", type=Path, default=Path("data/registry/banned_restricted.csv"))
    parser.add_argument("--contacts", type=Path, default=Path("data/registry/kvk_contacts.csv"))
    parser.add_argument("--as-on", default="2026-10-31")
    parser.add_argument("--url", default="https://ppqs.gov.in")
    args = parser.parse_args()

    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1

    with psycopg.connect(db_url) as conn:
        b = load_bans(conn, args.bans, as_on=args.as_on, url=args.url)
        c = load_contacts(conn, args.contacts)
    print(f"Loaded {b} ban_rule rows and {c} help_contact rows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
