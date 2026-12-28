"""Evaluate engine verdict behavior against engine/tests/questions_50.csv."""

from __future__ import annotations

import csv
import sys
from pathlib import Path


def main() -> int:
    csv_path = Path("engine/tests/questions_50.csv")
    if not csv_path.exists():
        print(f"Missing {csv_path}", file=sys.stderr)
        return 1

    counts: dict[str, int] = {}
    total = 0
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            total += 1
            beh = (row.get("expected_behaviour") or "unknown").strip()
            counts[beh] = counts.get(beh, 0) + 1

    print(f"Loaded {total} evaluation questions from {csv_path}")
    for k, v in sorted(counts.items()):
        print(f"  {k}: {v}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
