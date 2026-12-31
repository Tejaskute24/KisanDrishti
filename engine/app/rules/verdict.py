"""Pure verdict rule engine.

Section 3.4 — fixed order:
  1. if ingredient not identified                         -> UNKNOWN (not_in_registry)
  2. if any matching ban rule is unverified               -> UNKNOWN (ban_unchecked)
  3. if ban rule banned (all crops, or this crop)         -> BANNED
  4. if ban rule restricted (all crops, or this crop)     -> RESTRICTED (no dose)
  5. if crop not covered by our loaded data               -> UNKNOWN (crop_not_covered)
  6. if no verified use row for ingredient + crop (+pest) -> NOT_APPROVED
     (ONLY when crop_coverage.complete is True; otherwise UNKNOWN (crop_not_covered))
  7. if active banned list is not fully verified          -> UNKNOWN (ban_list_incomplete)
  8. if pest is "other or not sure"                       -> UNKNOWN (pest_unsure)
  9. if rows differ by formulation and none chosen        -> ask formulation
 10. else                                                 -> REGISTERED
       wait_days None -> wait is "unknown", never 0
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Literal

from .dose import compute_dose

VerdictStatus = Literal["banned", "restricted", "registered", "not_approved", "unknown"]

PEST_UNSURE_ID = "other_or_not_sure"


@dataclass(frozen=True)
class VerdictQuery:
    crop: str
    pest: str | None
    ingredient: str | None
    formulation: str | None = None


@dataclass(frozen=True)
class RegistryRowRecord:
    id: int
    source_id: int
    source_list: str
    source_as_on: date
    page: int
    row_no: int
    crop: str
    pest: str
    ingredient: str
    formulation: str
    percent: Decimal | float | None
    dose_ai_g_per_ha: Decimal | float | None
    dose_product_per_ha: Decimal | float | None
    dose_product_unit: str | None
    dose_text: str
    wait_days: int | None
    verified_at: object | None


@dataclass(frozen=True)
class BanRuleRecord:
    id: int
    source_id: int
    source_list: str
    source_as_on: date
    ingredient: str
    crop: str | None  # None means all crops
    status: Literal["banned", "restricted"]
    notification_ref: str | None
    effective_on: date | None
    note: str
    page: int
    verified_at: object | None


@dataclass(frozen=True)
class CoverageInfo:
    crop_complete: bool
    ban_list_complete: bool
    use_source_as_on: date | None = None
    ban_source_as_on: date | None = None


@dataclass(frozen=True)
class VerdictResult:
    status: VerdictStatus
    reason: str | None
    crop: str
    pest: str | None
    ingredient: str | None
    formulation: str | None
    dose: dict | None
    wait_days: int | None
    ban: dict | None
    source: dict | None
    registry_row_id: int | None = None
    ban_rule_id: int | None = None
    ask_formulation_choices: list[str] | None = None

    def to_dict(self) -> dict:
        return {
            "status": self.status,
            "reason": self.reason,
            "crop": self.crop,
            "pest": self.pest,
            "ingredient": self.ingredient,
            "formulation": self.formulation,
            "dose": self.dose,
            "wait_days": self.wait_days,
            "ban": self.ban,
            "source": self.source,
        }


def _norm(value: str | None) -> str:
    return (value or "").strip().lower()


def split_pests(pest_text: str | None) -> list[str]:
    """Split a combined pest cell into clean normalized pest names."""
    import re

    raw = _norm(pest_text)
    if not raw:
        return []
    raw = re.sub(r"^\s*pest\s*:\s*", "", raw)
    parts = re.split(r"\s*(?:,|;|&|\band\b)\s*", raw)
    cleaned: list[str] = []
    for p in parts:
        item = p.strip().lstrip("&").strip()
        # Strip unmatched leading/trailing parentheses
        if item.count("(") != item.count(")"):
            item = item.replace("(", "").replace(")", "").strip()
        item = re.sub(r"\s+", " ", item)
        if item and item not in cleaned:
            cleaned.append(item)
    return cleaned


def _split_components(ingredient: str) -> list[str]:
    """Split a mixture ingredient (e.g. 'a + b') into normalized component names."""
    return [part.strip() for part in _norm(ingredient).split("+") if part.strip()]


def _ban_matches(rule: BanRuleRecord, ingredient: str, crop: str) -> bool:
    rule_ing = _norm(rule.ingredient)
    if not rule_ing:
        return False
    components = _split_components(ingredient)
    if rule_ing != _norm(ingredient) and rule_ing not in components:
        return False
    return rule.crop is None or _norm(rule.crop) == _norm(crop)


def evaluate_verdict(
    query: VerdictQuery,
    rows: list[RegistryRowRecord],
    bans: list[BanRuleRecord],
    coverage: CoverageInfo,
) -> VerdictResult:
    crop = _norm(query.crop)
    pest = _norm(query.pest) if query.pest else None
    ingredient = _norm(query.ingredient) if query.ingredient else None
    formulation = _norm(query.formulation) if query.formulation else None

    # 1. Ingredient not identified
    if not ingredient:
        return VerdictResult(
            status="unknown",
            reason="not_in_registry",
            crop=crop,
            pest=pest,
            ingredient=None,
            formulation=None,
            dose=None,
            wait_days=None,
            ban=None,
            source=None,
        )

    matching_bans = [b for b in bans if _ban_matches(b, ingredient, crop)]

    # 2. Any matching ban rule is unverified
    if any(b.verified_at is None for b in matching_bans):
        return VerdictResult(
            status="unknown",
            reason="ban_unchecked",
            crop=crop,
            pest=pest,
            ingredient=ingredient,
            formulation=query.formulation,
            dose=None,
            wait_days=None,
            ban=None,
            source={
                "list": "CIB&RC banned",
                "as_on": coverage.ban_source_as_on.isoformat(),
                "page": None,
                "row": None,
            }
            if coverage.ban_source_as_on
            else None,
        )

    # 3. Ban rule banned (all crops or this crop)
    banned_match = next((b for b in matching_bans if b.status == "banned"), None)
    if banned_match is not None:
        return VerdictResult(
            status="banned",
            reason=None,
            crop=crop,
            pest=pest,
            ingredient=ingredient,
            formulation=query.formulation,
            dose=None,
            wait_days=None,
            ban={
                "ref": banned_match.notification_ref,
                "effective_on": banned_match.effective_on.isoformat()
                if banned_match.effective_on
                else None,
                "note": banned_match.note,
                "page": banned_match.page,
            },
            source={
                "list": banned_match.source_list,
                "as_on": banned_match.source_as_on.isoformat(),
                "page": banned_match.page,
                "row": None,
            },
            ban_rule_id=banned_match.id,
        )

    # 4. Ban rule restricted (all crops or this crop) -> no dose
    restricted_match = next(
        (b for b in matching_bans if b.status == "restricted"), None
    )
    if restricted_match is not None:
        return VerdictResult(
            status="restricted",
            reason=None,
            crop=crop,
            pest=pest,
            ingredient=ingredient,
            formulation=query.formulation,
            dose=None,
            wait_days=None,
            ban={
                "ref": restricted_match.notification_ref,
                "effective_on": restricted_match.effective_on.isoformat()
                if restricted_match.effective_on
                else None,
                "note": restricted_match.note,
                "page": restricted_match.page,
            },
            source={
                "list": restricted_match.source_list,
                "as_on": restricted_match.source_as_on.isoformat(),
                "page": restricted_match.page,
                "row": None,
            },
            ban_rule_id=restricted_match.id,
        )

    # 8 (early check for unsure pest before saying not_approved)
    if pest == PEST_UNSURE_ID:
        return VerdictResult(
            status="unknown",
            reason="pest_unsure",
            crop=crop,
            pest=pest,
            ingredient=ingredient,
            formulation=query.formulation,
            dose=None,
            wait_days=None,
            ban=None,
            source=None,
        )

    # Filter verified use rows for ingredient + crop (+ pest if provided)
    verified_rows = [
        r
        for r in rows
        if r.verified_at is not None
        and _norm(r.crop) == crop
        and _norm(r.ingredient) == ingredient
        and (pest is None or _norm(r.pest) == pest or pest in split_pests(r.pest))
    ]

    # 5 & 6. No verified use row -> NOT_APPROVED only when crop coverage is complete
    if not verified_rows:
        if not coverage.crop_complete:
            return VerdictResult(
                status="unknown",
                reason="crop_not_covered",
                crop=crop,
                pest=pest,
                ingredient=ingredient,
                formulation=query.formulation,
                dose=None,
                wait_days=None,
                ban=None,
                source={
                    "list": "CIB&RC use",
                    "as_on": coverage.use_source_as_on.isoformat(),
                    "page": None,
                    "row": None,
                }
                if coverage.use_source_as_on
                else None,
            )
        if not coverage.ban_list_complete:
            return VerdictResult(
                status="unknown",
                reason="ban_list_incomplete",
                crop=crop,
                pest=pest,
                ingredient=ingredient,
                formulation=query.formulation,
                dose=None,
                wait_days=None,
                ban=None,
                source={
                    "list": "CIB&RC use",
                    "as_on": coverage.use_source_as_on.isoformat(),
                    "page": None,
                    "row": None,
                }
                if coverage.use_source_as_on
                else None,
            )
        # Listed on this crop but against other pests is a different answer.
        listed_on_crop = any(
            r.verified_at is not None
            and _norm(r.crop) == crop
            and _norm(r.ingredient) == ingredient
            for r in rows
        )
        return VerdictResult(
            status="not_approved",
            reason="pest_not_listed" if listed_on_crop else "no_row",
            crop=crop,
            pest=pest,
            ingredient=ingredient,
            formulation=query.formulation,
            dose=None,
            wait_days=None,
            ban=None,
            source={
                "list": "CIB&RC use",
                "as_on": coverage.use_source_as_on.isoformat(),
                "page": None,
                "row": None,
            }
            if coverage.use_source_as_on
            else None,
        )

    # 7. Active banned list must be fully verified before returning REGISTERED
    if not coverage.ban_list_complete:
        return VerdictResult(
            status="unknown",
            reason="ban_list_incomplete",
            crop=crop,
            pest=pest,
            ingredient=ingredient,
            formulation=query.formulation,
            dose=None,
            wait_days=None,
            ban=None,
            source={
                "list": "CIB&RC banned",
                "as_on": coverage.ban_source_as_on.isoformat(),
                "page": None,
                "row": None,
            }
            if coverage.ban_source_as_on
            else None,
        )

    # 9. Formulation disambiguation
    if formulation:
        form_rows = [r for r in verified_rows if _norm(r.formulation) == formulation]
        if not form_rows:
            return VerdictResult(
                status="unknown",
                reason="no_row",
                crop=crop,
                pest=pest,
                ingredient=ingredient,
                formulation=query.formulation,
                dose=None,
                wait_days=None,
                ban=None,
                source=None,
            )
        chosen = form_rows[0]
    else:
        distinct_forms = sorted({r.formulation for r in verified_rows})
        if len(distinct_forms) > 1:
            return VerdictResult(
                status="unknown",
                reason="no_row",
                crop=crop,
                pest=pest,
                ingredient=ingredient,
                formulation=None,
                dose=None,
                wait_days=None,
                ban=None,
                source=None,
                ask_formulation_choices=distinct_forms,
            )
        chosen = verified_rows[0]

    # 10. REGISTERED (wait_days None stays None -> unknown, never 0)
    dose = compute_dose(
        dose_text=chosen.dose_text,
        ai_g_per_ha=chosen.dose_ai_g_per_ha,
        percent=chosen.percent,
        dose_product_per_ha=chosen.dose_product_per_ha,
        dose_product_unit=chosen.dose_product_unit,
    )

    return VerdictResult(
        status="registered",
        reason=None,
        crop=chosen.crop,
        pest=chosen.pest,
        ingredient=chosen.ingredient,
        formulation=chosen.formulation,
        dose={
            "text": dose.text,
            "ai_g_per_ha": dose.ai_g_per_ha,
            "product_per_acre_approx": dose.product_per_acre_approx,
            "unit": dose.unit,
        },
        wait_days=chosen.wait_days,
        ban=None,
        source={
            "list": chosen.source_list,
            "as_on": chosen.source_as_on.isoformat(),
            "page": chosen.page,
            "row": chosen.row_no,
        },
        registry_row_id=chosen.id,
    )
