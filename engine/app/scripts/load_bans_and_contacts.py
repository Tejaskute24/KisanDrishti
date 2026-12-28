"""CLI loader for banned_restricted.csv and kvk_contacts.csv into PostgreSQL."""

from __future__ import annotations

import argparse
import csv
import hashlib
import os
import re
import sys
from pathlib import Path

import psycopg

from app.matching.matcher import canonical_ingredient

REPO_ROOT = Path(__file__).resolve().parents[3]

CROP_SYNONYMS: dict[str, str] = {
    "jowar": "sorghum",
    "bhindi": "okra",
}

NOTIFICATION_REF_RE = re.compile(
    r"\b(?:S\.O\.|G\.S\.R\.|SO|GSR)\s*\d+(?:\s*\([A-Z]\))?", re.IGNORECASE
)


def normalize_crop(name: str) -> str:
    cleaned = (name or "").strip().lower()
    return CROP_SYNONYMS.get(cleaned, cleaned)


def combined_sha256(bans_path: Path, restricted_crops_path: Path | None) -> str:
    h = hashlib.sha256()
    h.update(bans_path.read_bytes())
    if restricted_crops_path and restricted_crops_path.exists():
        h.update(b"|")
        h.update(restricted_crops_path.read_bytes())
    return h.hexdigest()


def read_restricted_crops(csv_path: Path | None) -> dict[str, list[str]]:
    if not csv_path or not csv_path.exists():
        return {}
    mapping: dict[str, list[str]] = {}
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            ing = canonical_ingredient(row.get("ingredient") or "")
            crop = normalize_crop(row.get("crop") or "")
            if not ing or not crop:
                continue
            mapping.setdefault(ing, [])
            if crop not in mapping[ing]:
                mapping[ing].append(crop)
    return mapping


def _extract_notification_ref(details: str) -> str | None:
    m = NOTIFICATION_REF_RE.search(details or "")
    return m.group(0).strip() if m else None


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


def load_bans(
    conn: psycopg.Connection,
    csv_path: Path,
    *,
    as_on: str,
    url: str,
    restricted_crops_path: Path | None = None,
) -> int:
    digest = combined_sha256(csv_path, restricted_crops_path)
    crop_map = read_restricted_crops(restricted_crops_path)
    count = 0
    with conn.cursor() as cur:
        cur.execute(
            "update registry_source set active = false where list_kind = 'banned' and active = true"
        )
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
                ingredient = canonical_ingredient(row["name"])
                note = (row.get("details") or row["status"]).strip()
                notif_ref = _extract_notification_ref(note)
                target_crops: list[str | None] = (
                    list(crop_map[ingredient])
                    if status == "restricted" and ingredient in crop_map
                    else [None]
                )
                for crop in target_crops:
                    cur.execute(
                        """
                        select 1 from ban_rule
                        where source_id = %s and lower(ingredient) = %s
                          and ((crop is null and %s::text is null) or lower(crop) = lower(%s))
                          and status = %s
                        limit 1
                        """,
                        (source_id, ingredient, crop, crop, status),
                    )
                    if cur.fetchone():
                        continue
                    cur.execute(
                        """
                        insert into ban_rule (source_id, ingredient, crop, status, notification_ref, note, page, verified_at)
                        values (%s, %s, %s, %s, %s, %s, %s, now())
                        """,
                        (source_id, ingredient, crop, status, notif_ref, note, idx),
                    )
                    count += 1
    conn.commit()
    return count


def load_contacts(conn: psycopg.Connection, csv_path: Path) -> int:
    count = 0
    with conn.cursor() as cur:
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                district = row["district"].strip()
                name = row["kvk_name"].strip()
                phone = row["phone"].strip()
                source_url = row["source_url"].strip()
                cur.execute(
                    """
                    select 1 from help_contact
                    where lower(district) = lower(%s) and lower(name) = lower(%s) and phone = %s
                    limit 1
                    """,
                    (district, name, phone),
                )
                if cur.fetchone():
                    continue
                cur.execute(
                    """
                    insert into help_contact (district, name, phone, source_url)
                    values (%s, %s, %s, %s)
                    """,
                    (district, name, phone, source_url),
                )
                count += 1
    conn.commit()
    return count


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--bans",
        type=Path,
        default=REPO_ROOT / "data" / "registry" / "banned_restricted.csv",
    )
    parser.add_argument(
        "--restricted-crops",
        type=Path,
        default=REPO_ROOT / "data" / "registry" / "restricted_crops.csv",
    )
    parser.add_argument(
        "--contacts",
        type=Path,
        default=REPO_ROOT / "data" / "registry" / "kvk_contacts.csv",
    )
    parser.add_argument("--as-on", default="2026-10-31")
    parser.add_argument("--url", default="https://ppqs.gov.in")
    args = parser.parse_args()

    _load_dotenv_if_needed()
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1

    with psycopg.connect(db_url) as conn:
        b = load_bans(
            conn,
            args.bans,
            as_on=args.as_on,
            url=args.url,
            restricted_crops_path=args.restricted_crops,
        )
        c = load_contacts(conn, args.contacts)
    print(f"Loaded {b} ban_rule rows and {c} help_contact rows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
