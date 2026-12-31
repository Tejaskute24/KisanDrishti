"""Dose conversion rules.

Section 3.5:
  product_per_ha = ai_g_per_ha / (percent / 100)
  per_acre = product_per_ha / 2.47105

Prefer the label's own formulation dose when present.
Round to whole ml/g and never invent a conversion.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

HA_TO_ACRE = Decimal("2.47105")


@dataclass(frozen=True)
class DoseResult:
    text: str
    ai_g_per_ha: float | None
    product_per_acre_approx: int | None
    unit: str | None


def compute_dose(
    *,
    dose_text: str,
    ai_g_per_ha: Decimal | float | None,
    percent: Decimal | float | None,
    dose_product_per_ha: Decimal | float | None,
    dose_product_unit: str | None,
) -> DoseResult:
    ai_dec = Decimal(str(ai_g_per_ha)) if ai_g_per_ha is not None else None
    pct_dec = Decimal(str(percent)) if percent is not None else None
    prod_ha_dec = (
        Decimal(str(dose_product_per_ha)) if dose_product_per_ha is not None else None
    )

    per_acre: int | None = None

    if prod_ha_dec is not None and prod_ha_dec > 0 and dose_product_unit in ("ml", "g"):
        per_acre = int(
            (prod_ha_dec / HA_TO_ACRE).quantize(Decimal(1), rounding=ROUND_HALF_UP)
        )
    elif (
        dose_product_unit in ("ml", "g")
        and ai_dec is not None
        and ai_dec > 0
        and pct_dec is not None
        and Decimal(0) < pct_dec <= Decimal(100)
    ):
        product_per_ha = ai_dec / (pct_dec / Decimal(100))
        per_acre = int(
            (product_per_ha / HA_TO_ACRE).quantize(Decimal(1), rounding=ROUND_HALF_UP)
        )

    return DoseResult(
        text=dose_text,
        ai_g_per_ha=float(ai_dec) if ai_dec is not None else None,
        product_per_acre_approx=per_acre,
        unit=dose_product_unit if per_acre is not None else None,
    )
