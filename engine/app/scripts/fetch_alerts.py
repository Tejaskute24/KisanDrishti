"""Fetch IMD district rain warnings into the bulletin table.

Reads the same public map layer that mausam.imd.gov.in uses for its district
warning page. Nothing is written for a district with no rain warning, and the
new forecast replaces the older one. Run it once a day.

    python -m app.scripts.fetch_alerts
    python -m app.scripts.fetch_alerts --dry-run
"""

from __future__ import annotations

import argparse
import json
import pathlib
import sys
from datetime import date, timedelta

import httpx
import psycopg

from app.scripts.load_bulletins import read_database_url

PAGE_URL = "https://mausam.imd.gov.in/responsive/districtWiseWarningGIS.php"
WFS_URL = "https://reactjs.imd.gov.in/geoserver/ows"
RAIN_CODES = {"2", "16", "17"}  # heavy, very heavy, extremely heavy rain

# App district name -> (names IMD may use, Marathi, Hindi)
DISTRICTS: dict[str, tuple[tuple[str, ...], str, str]] = {
    "Nashik": (("NASHIK",), "नाशिक", "नाशिक"),
    "Ahmednagar": (("AHMEDNAGAR", "AHILYANAGAR"), "अहमदनगर", "अहमदनगर"),
    "Dhule": (("DHULE",), "धुळे", "धुले"),
    "Jalgaon": (("JALGAON",), "जळगाव", "जलगांव"),
    "Kolhapur": (("KOLHAPUR",), "कोल्हापूर", "कोल्हापुर"),
    "Nandurbar": (("NANDURBAR",), "नंदुरबार", "नंदुरबार"),
    "Pune": (("PUNE",), "पुणे", "पुणे"),
    "Sangli": (("SANGLI",), "सांगली", "सांगली"),
    "Satara": (("SATARA",), "सातारा", "सतारा"),
    "Solapur": (("SOLAPUR",), "सोलापूर", "सोलापुर"),
}


def rain_warning(district: str, props: dict[str, object]) -> dict[str, object] | None:
    """One bulletin row from an IMD district record, or None when no heavy rain."""
    issued = date.fromisoformat(str(props["Date"])[:10])
    days = [
        issued + timedelta(days=i - 1)
        for i in range(1, 6)
        if RAIN_CODES & set(str(props.get(f"Day_{i}") or "").split(","))
    ]
    if not days:
        return None
    when = ", ".join(d.strftime("%d-%m-%Y") for d in days)
    _, mr, hi = DISTRICTS[district]
    return {
        "district": district,
        "issued_on": issued,
        "valid_to": days[-1],
        "body": {
            "en": f"IMD warns of heavy rain in {district} district on {when}.",
            "mr": f"IMD चा इशारा: {mr} जिल्ह्यात {when} रोजी जोरदार पाऊस.",
            "hi": f"IMD की चेतावनी: {hi} ज़िले में {when} को भारी बारिश।",
        },
    }


def fetch() -> dict[str, dict[str, object]]:
    names = [n for entry in DISTRICTS.values() for n in entry[0]]
    listed = ",".join(f"'{n}'" for n in names)
    params = {
        "service": "WFS",
        "version": "1.0.0",
        "request": "GetFeature",
        "typename": "imd:district_warnings_india",
        "outputFormat": "application/json",
        "propertyName": "District,Date,Day_1,Day_2,Day_3,Day_4,Day_5",
        "CQL_FILTER": f"District IN ({listed})",
    }
    resp = httpx.get(WFS_URL, params=params, timeout=120.0)
    resp.raise_for_status()
    found: dict[str, dict[str, object]] = {}
    for feature in resp.json()["features"]:
        props = feature["properties"]
        for district, (imd_names, _, _) in DISTRICTS.items():
            if str(props["District"]).upper() in imd_names:
                found[district] = props
    return found


def store(conn: psycopg.Connection, records: dict[str, dict[str, object]]) -> int:
    written = 0
    with conn.cursor() as cur:
        for district, props in records.items():
            cur.execute(
                "delete from bulletin where source = 'IMD' and kind = 'rain'"
                " and district = %s and is_sample = false",
                (district,),
            )
            row = rain_warning(district, props)
            if row is None:
                continue
            cur.execute(
                """
                insert into bulletin
                  (kind, source, district, body, url, issued_on, valid_to, is_sample)
                values ('rain', 'IMD', %s, %s::jsonb, %s, %s, %s, false)
                """,
                (
                    district,
                    json.dumps(row["body"], ensure_ascii=False),
                    PAGE_URL,
                    row["issued_on"],
                    row["valid_to"],
                ),
            )
            written += 1
    conn.commit()
    return written


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    records = fetch()
    if args.dry_run:
        warnings = sum(1 for d, p in records.items() if rain_warning(d, p))
        print(f"IMD returned {len(records)} districts, {warnings} with heavy rain.")
        return 0

    db_url = read_database_url(pathlib.Path(__file__).resolve().parents[3])
    if not db_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 1
    with psycopg.connect(db_url) as conn:
        written = store(conn, records)
    print(f"IMD returned {len(records)} districts, wrote {written} rain warnings.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
