"""Audit drafted crop CSVs for missing wait_days, non-hectare doses, duplicates, and shifts.

Never edits verified_by or verified_at. Writes one markdown report per crop in
data/registry/audit/.
"""

from __future__ import annotations

import csv
import re
from collections import Counter, defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = REPO_ROOT / "data" / "registry"
DRAFT_CSV = DATA_DIR / "use_all_crops_draft.csv"
REVIEW_DIR = DATA_DIR / "review"
AUDIT_DIR = DATA_DIR / "audit"

_NON_HA_RE = re.compile(
    r"(%|100\s*l|per\s*tree|/tree|ppm|g/l|ml/l|seed\s*weight|per\s*kg\s*seed)", re.I
)


def audit_csv(rows: list[dict[str, str]]) -> tuple[list[dict[str, str]], dict[str, int]]:
    key_counts = Counter(
        ((r.get("source_doc") or ""), (r.get("page") or ""), (r.get("row_no") or ""), (r.get("pest") or ""))
        for r in rows
    )
    flagged_rows: list[dict[str, str]] = []
    flag_totals: dict[str, int] = defaultdict(int)

    for r in rows:
        flags: list[str] = []
        if not (r.get("wait_days") or "").strip():
            flags.append("wait_unknown")
        if _NON_HA_RE.search(r.get("dose_text") or ""):
            flags.append("non_ha_dose")
        if not (r.get("ingredient") or "").strip():
            flags.append("missing_ingredient")
        if not (r.get("formulation") or "").strip():
            flags.append("missing_formulation")
        key = ((r.get("source_doc") or ""), (r.get("page") or ""), (r.get("row_no") or ""), (r.get("pest") or ""))
        if key_counts[key] > 1:
            flags.append("duplicate_key")
        if flags:
            for fl in flags:
                flag_totals[fl] += 1
            flagged_rows.append({**r, "audit_flags": ";".join(flags)})

    return flagged_rows, dict(sorted(flag_totals.items()))


def write_crop_reports() -> dict[str, tuple[int, int]]:
    AUDIT_DIR.mkdir(parents=True, exist_ok=True)
    by_crop: dict[str, list[dict[str, str]]] = defaultdict(list)

    with DRAFT_CSV.open("r", encoding="utf-8", newline="") as fh:
        for r in csv.DictReader(fh):
            crop = (r.get("crop") or "").strip().lower()
            if crop:
                by_crop[crop].append(r)

    summary: dict[str, tuple[int, int]] = {}
    for crop, rows in sorted(by_crop.items()):
        flagged, totals = audit_csv(rows)
        summary[crop] = (len(rows), len(flagged))
        report = AUDIT_DIR / f"{crop}_audit.md"
        lines = [
            f"# Audit report: {crop}",
            "",
            f"- Total draft rows: **{len(rows)}**",
            f"- Flagged rows: **{len(flagged)}**",
            f"- Flag counts: `{totals}`",
            "",
            "| PDF | Page | Row | Product | Pest | Wait | Flags |",
            "|---|---:|---:|---|---|---|---|",
        ]
        for r in flagged:
            lines.append(
                f"| {r.get('source_doc','')} | {r.get('page','')} | {r.get('row_no','')} "
                f"| {r.get('formulation','')} | {r.get('pest','')} | {r.get('wait_days','') or 'unknown'} "
                f"| {r['audit_flags']} |"
            )
        report.write_text("\n".join(lines) + "\n", encoding="utf-8")

    return summary


if __name__ == "__main__":
    results = write_crop_reports()
    print(f"Wrote {len(results)} audit reports to {AUDIT_DIR}")
    for crop, (total, fl) in results.items():
        print(f"  {crop}: {total} rows, {fl} flagged")
