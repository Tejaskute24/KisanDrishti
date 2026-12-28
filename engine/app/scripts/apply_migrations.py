"""Apply db/migrations/*.sql and db/seed/001_demo_org.sql using DATABASE_URL from .env."""
from __future__ import annotations

import pathlib

import psycopg


def read_database_url(env_path: pathlib.Path) -> str:
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip()
    return ""


def main() -> int:
    root = pathlib.Path(__file__).resolve().parents[3]
    db_url = read_database_url(root / ".env")
    if not db_url:
        raise SystemExit("DATABASE_URL is empty in .env")

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("select version()")
            print("Connected OK:", cur.fetchone()[0][:40])
            for p in sorted((root / "db" / "migrations").glob("*.sql")):
                cur.execute(p.read_text(encoding="utf-8"))
                print("Applied:", p.name)
            seed = root / "db" / "seed" / "001_demo_org.sql"
            if seed.exists():
                cur.execute(seed.read_text(encoding="utf-8"))
                print("Applied:", seed.name)
        conn.commit()
        with conn.cursor() as cur:
            cur.execute("select count(*) from pg_tables where schemaname = 'public'")
            print("Public tables count:", cur.fetchone()[0])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
