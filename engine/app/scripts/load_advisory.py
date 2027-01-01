"""Load crop advisory rows from a CSV into the `advisory` table (migration 010).

Safety rules:
- Never invents verified_by or verified_at.
- Rejects rows where only one of verified_by / verified_at is set.
- Only rows with verified_at populated are served by the engine.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
from pathlib import Path

import psycopg


def _clean(val: str | None) -> str:
    return " ".join((val or "").strip().split())


def load_advisory(csv_path: Path, database_url: str) -> tuple[int, int]:
    if not csv_path.exists():
        raise FileNotFoundError(f"Advisory CSV not found: {csv_path}")

    inserted = 0
    verified = 0

    with csv_path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        rows = list(reader)

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            for idx, row in enumerate(rows, start=2):
                crop = _clean(row.get("crop")).lower()
                topic = _clean(row.get("topic")).lower()
                source_name = _clean(row.get("source_name"))
                url = _clean(row.get("url"))
                page = _clean(row.get("page")) or None
                published_on = _clean(row.get("published_on")) or None
                verified_by = _clean(row.get("verified_by")) or None
                verified_at = _clean(row.get("verified_at")) or None

                if not crop or not topic or not source_name or not url:
                    raise ValueError(
                        f"Line {idx}: crop, topic, source_name, and url are required"
                    )
                if (verified_by is None) != (verified_at is None):
                    raise ValueError(
                        f"Line {idx}: verified_by and verified_at must both be set or both be blank"
                    )

                body = {
                    "en": (row.get("body_en") or "").strip(),
                    "hi": (row.get("body_hi") or "").strip(),
                    "mr": (row.get("body_mr") or "").strip(),
                }

                cur.execute(
                    """
                    insert into advisory
                        (crop, topic, body, source_name, url, page, published_on, verified_by, verified_at)
                    values
                        (%s, %s, %s::jsonb, %s, %s, %s, %s, %s, %s)
                    on conflict (crop, topic, source_name, url) do update set
                        body = excluded.body,
                        page = excluded.page,
                        published_on = excluded.published_on,
                        verified_by = excluded.verified_by,
                        verified_at = excluded.verified_at
                    """,
                    (
                        crop,
                        topic,
                        json.dumps(body, ensure_ascii=False),
                        source_name,
                        url,
                        page,
                        published_on,
                        verified_by,
                        verified_at,
                    ),
                )
                inserted += 1
                if verified_at:
                    verified += 1
        conn.commit()

    return inserted, verified


def main() -> int:
    parser = argparse.ArgumentParser(description="Load advisory CSV into Postgres.")
    parser.add_argument("csv_path", type=Path, help="Path to advisory CSV file")
    args = parser.parse_args()

    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        print("ERROR: DATABASE_URL is not set.", file=sys.stderr)
        return 1

    total, verified = load_advisory(args.csv_path, database_url)
    print(f"Loaded {total} advisory rows ({verified} verified, {total - verified} draft).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
