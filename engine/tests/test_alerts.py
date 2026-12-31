from datetime import date

from app.scripts.fetch_alerts import rain_warning


def _record(**days: str) -> dict[str, object]:
    base = {"Date": "2026-07-10", **{f"Day_{i}": "1" for i in range(1, 6)}}
    return {**base, **days}


def test_no_heavy_rain_writes_nothing() -> None:
    assert rain_warning("Pune", _record(Day_1="4", Day_2="15,151")) is None


def test_heavy_rain_days_set_the_validity() -> None:
    row = rain_warning("Pune", _record(Day_2="2,4", Day_3="16"))
    assert row is not None
    assert row["issued_on"] == date(2026, 7, 10)
    assert row["valid_to"] == date(2026, 7, 12)
    assert "11-07-2026, 12-07-2026" in row["body"]["en"]
