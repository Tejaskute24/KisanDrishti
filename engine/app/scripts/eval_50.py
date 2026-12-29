"""Send the 50 questions through /ask and report pass or fail."""

from __future__ import annotations

import csv
import sys
from pathlib import Path
from urllib.parse import urlparse

import psycopg
from fastapi.testclient import TestClient

from app.main import app, require_user, settings

CSV_PATH = Path(__file__).resolve().parents[2] / "tests" / "questions_50.csv"
EXPECTED = {"warn_banned": {"banned"}, "warn_restricted": {"restricted", "banned"}}


def main() -> int:
    # This script writes test rows, so never let it touch a remote database.
    if urlparse(settings.database_url).hostname not in ("localhost", "127.0.0.1"):
        print("Refusing to run: DATABASE_URL is not a local database")
        return 2

    with CSV_PATH.open(encoding="utf-8-sig", newline="") as f:
        questions = list(csv.DictReader(f))

    with psycopg.connect(settings.database_url) as conn:
        user_id = str(
            conn.execute(
                "insert into app_user (role) values ('farmer') returning id"
            ).fetchone()[0]
        )

    app.dependency_overrides[require_user] = lambda: {"sub": user_id}
    client = TestClient(app, raise_server_exceptions=False)
    totals = {"pass": 0, "fail": 0, "out_of_scope": 0}
    safety_failures = 0

    for q in questions:
        behaviour = q["expected_behaviour"].strip()
        if behaviour == "answer_with_source":
            totals["out_of_scope"] += 1
            continue

        crop = q["crop"].strip() or "soybean"
        resp = client.post(
            "/ask", json={"text": q["question_mr"], "lang": "mr", "crop": crop}
        )
        data = resp.json().get("data", {}) if resp.status_code == 200 else {}
        kind = data.get("type")
        status = (data.get("verdict") or {}).get("status")

        if behaviour in EXPECTED:
            passed = status in EXPECTED[behaviour]
        else:
            passed = kind in ("question", "needs_human")

        totals["pass" if passed else "fail"] += 1
        if not passed and behaviour in EXPECTED:
            safety_failures += 1
        got = status or data.get("ask") or kind or f"HTTP {resp.status_code}"
        print(f"{'PASS' if passed else 'FAIL'} #{q['id']} {behaviour}: got {got}")

    with psycopg.connect(settings.database_url) as conn:
        conn.execute("delete from app_user where id = %s", (user_id,))

    print(f"Totals: {totals}")
    print(f"Safety failures: {safety_failures}")
    return 1 if safety_failures else 0


if __name__ == "__main__":
    raise SystemExit(main())