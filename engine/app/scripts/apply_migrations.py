"""Apply db/migrations/*.sql idempotently using schema_migrations tracking."""

from __future__ import annotations

import os
import pathlib

import psycopg


def read_database_url(env_path: pathlib.Path) -> str:
    env_val = os.environ.get("DATABASE_URL", "").strip()
    if env_val:
        return env_val
    if not env_path.exists():
        return ""
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip()
    return ""


def _table_exists(cur: psycopg.Cursor, table: str) -> bool:
    cur.execute(
        "select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = %s)",
        (table,),
    )
    return bool(cur.fetchone()[0])


def _backfill_existing_migrations(cur: psycopg.Cursor) -> list[str]:
    """Detect which of 001..008 are already present when schema_migrations is empty."""
    checks = [
        ("001_registry.sql", "registry_source"),
        ("002_accounts.sql", "app_user"),
        ("003_farm.sql", "field"),
        ("004_ask.sql", "ask_session"),
        ("005_log.sql", "spray_log"),
        ("006_extras.sql", "help_contact"),
    ]
    recorded: list[str] = []
    for fname, table in checks:
        if _table_exists(cur, table):
            recorded.append(fname)
    if "006_extras.sql" in recorded:
        # 007_lockdown enables RLS on public tables; check registry_source.
        cur.execute(
            "select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace "
            "where n.nspname = 'public' and c.relname = 'registry_source'"
        )
        row = cur.fetchone()
        if row and row[0]:
            recorded.append("007_lockdown.sql")
    if _table_exists(cur, "bulletin"):
        cur.execute(
            "select pg_get_constraintdef(oid) from pg_constraint "
            "where conrelid = 'public.bulletin'::regclass and contype = 'c'"
        )
        defs = " ".join(r[0] for r in cur.fetchall())
        if "MPKV" in defs or "crop_advisory" in defs:
            recorded.append("008_bulletin_mpkv.sql")

    for fname in recorded:
        cur.execute(
            "insert into schema_migrations (filename) values (%s) on conflict (filename) do nothing",
            (fname,),
        )
    return recorded


def main() -> int:
    root = pathlib.Path(__file__).resolve().parents[3]
    db_url = read_database_url(root / ".env")
    if not db_url:
        raise SystemExit("DATABASE_URL is not set in environment or .env")

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("select version()")
            print("Connected OK:", cur.fetchone()[0][:40])
            cur.execute(
                """
                create table if not exists schema_migrations (
                  filename text primary key,
                  applied_at timestamptz not null default now()
                )
                """
            )
            cur.execute("select filename from schema_migrations")
            applied = {r[0] for r in cur.fetchall()}

            if not applied and _table_exists(cur, "registry_source"):
                backfilled = _backfill_existing_migrations(cur)
                applied.update(backfilled)
                print("Backfilled existing migrations:", ", ".join(backfilled))

            for p in sorted((root / "db" / "migrations").glob("*.sql")):
                if p.name in applied:
                    print("Skipped (already applied):", p.name)
                    continue
                cur.execute(p.read_text(encoding="utf-8"))
                cur.execute(
                    "insert into schema_migrations (filename) values (%s) on conflict (filename) do nothing",
                    (p.name,),
                )
                applied.add(p.name)
                print("Applied:", p.name)

            seed = root / "db" / "seed" / "001_demo_org.sql"
            if seed.exists() and "seed:001_demo_org.sql" not in applied:
                cur.execute(seed.read_text(encoding="utf-8"))
                cur.execute(
                    "insert into schema_migrations (filename) values (%s) on conflict (filename) do nothing",
                    ("seed:001_demo_org.sql",),
                )
                print("Applied:", seed.name)
        conn.commit()
        with conn.cursor() as cur:
            cur.execute("select count(*) from pg_tables where schemaname = 'public'")
            print("Public tables count:", cur.fetchone()[0])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
