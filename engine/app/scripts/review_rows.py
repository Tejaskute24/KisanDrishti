"""Interactive CLI tool to review one crop's CSV in data/registry/review/.

Rules:
- Shows one row at a time with source_doc, page, row_no, and every field.
- Supports accept (writes reviewer name + current UTC timestamp), edit, reject, or quit.
- No bulk accept.
- Saves after every single row so review can be resumed anytime.
"""

from __future__ import annotations

import argparse
import csv
import sys
from datetime import datetime, timezone
from pathlib import Path

EDITABLE_FIELDS = (
    "crop",
    "pest",
    "ingredient",
    "formulation",
    "percent",
    "dose_ai_g_per_ha",
    "dose_product_per_ha",
    "dose_product_unit",
    "dose_text",
    "wait_days",
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def load_review_csv(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        cols = list(reader.fieldnames or [])
        if "review_status" not in cols:
            cols.append("review_status")
        rows = []
        for row in reader:
            row.setdefault("review_status", "")
            rows.append(row)
    return cols, rows


def save_review_csv(path: Path, cols: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=cols)
        writer.writeheader()
        writer.writerows(rows)


def apply_decision(
    row: dict[str, str],
    decision: str,
    reviewer: str,
    edits: dict[str, str] | None = None,
    timestamp: str | None = None,
) -> dict[str, str]:
    """Apply a single-row review decision without ever inventing reviewer data."""
    action = decision.strip().lower()
    if action == "accept":
        if not reviewer.strip():
            raise ValueError("Reviewer name is required to accept a row.")
        row["verified_by"] = reviewer.strip()
        row["verified_at"] = timestamp or _now_iso()
        row["review_status"] = "accepted"
    elif action == "reject":
        row["verified_by"] = ""
        row["verified_at"] = ""
        row["review_status"] = "rejected"
    elif action == "edit":
        for k, v in (edits or {}).items():
            if k in EDITABLE_FIELDS:
                row[k] = v
        row["review_status"] = row.get("review_status") or "edited"
    else:
        raise ValueError(f"Unknown decision: {decision!r}")
    return row


def run_interactive(path: Path, reviewer: str) -> int:
    cols, rows = load_review_csv(path)
    total = len(rows)
    reviewed = 0

    for idx, row in enumerate(rows, start=1):
        status = (row.get("review_status") or "").strip().lower()
        if status in ("accepted", "rejected"):
            continue

        print(f"\n--- Row {idx}/{total} ({path.name}) ---")
        for col in cols:
            print(f"  {col}: {row.get(col, '')}")

        while True:
            cmd = input("[a]ccept / [e]dit / [r]eject / [s]kip / [q]uit > ").strip().lower()
            if cmd == "a":
                apply_decision(row, "accept", reviewer=reviewer)
                save_review_csv(path, cols, rows)
                reviewed += 1
                print("  -> Accepted and saved.")
                break
            if cmd == "r":
                apply_decision(row, "reject", reviewer=reviewer)
                save_review_csv(path, cols, rows)
                reviewed += 1
                print("  -> Rejected and saved.")
                break
            if cmd == "e":
                field = input(f"  Field to edit {EDITABLE_FIELDS}: ").strip()
                if field not in EDITABLE_FIELDS:
                    print("  -> Not an editable field.")
                    continue
                val = input(f"  New value for {field}: ")
                apply_decision(row, "edit", reviewer=reviewer, edits={field: val})
                save_review_csv(path, cols, rows)
                print(f"  -> Updated {field} and saved. Now accept, reject, or edit again.")
                continue
            if cmd == "s":
                print("  -> Skipped.")
                break
            if cmd == "q":
                print(f"Stopped after saving {reviewed} decision(s).")
                return 0
            print("  -> Enter a, e, r, s, or q.")

    print(f"Finished reviewing {path.name} ({reviewed} decision(s) saved in this session).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Review one crop CSV row by row.")
    parser.add_argument("csv_path", type=Path, help="Path to data/registry/review/<crop>_review.csv")
    parser.add_argument("--reviewer", required=True, help="Your name/handle for verified_by")
    args = parser.parse_args()

    if not args.csv_path.exists():
        print(f"ERROR: File not found: {args.csv_path}", file=sys.stderr)
        return 1
    if not args.reviewer.strip():
        print("ERROR: --reviewer must be non-empty.", file=sys.stderr)
        return 1
    return run_interactive(args.csv_path, args.reviewer)


if __name__ == "__main__":
    raise SystemExit(main())
