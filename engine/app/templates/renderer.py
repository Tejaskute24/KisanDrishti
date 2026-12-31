"""Template renderer and spoken number safety check."""

from __future__ import annotations

import json
import re
from pathlib import Path

TEMPLATES_DIR = Path(__file__).parent
_CACHE: dict[str, dict[str, str]] = {}

DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")


def load_templates(lang: str) -> dict[str, str]:
    safe_lang = lang if lang in ("mr", "hi", "en") else "en"
    if safe_lang not in _CACHE:
        path = TEMPLATES_DIR / f"{safe_lang}.json"
        _CACHE[safe_lang] = json.loads(path.read_text(encoding="utf-8"))
    return _CACHE[safe_lang]


def _extract_numbers(text: str) -> set[str]:
    normalized = text.translate(DEVANAGARI_DIGITS)
    return {
        n.rstrip("0").rstrip(".") if "." in n else n
        for n in NUMBER_RE.findall(normalized)
    }


def _collect_allowed_numbers(obj: object) -> set[str]:
    allowed: set[str] = set()
    if obj is None:
        return allowed
    if isinstance(obj, bool):
        return allowed
    if isinstance(obj, (int, float)):
        raw = str(obj)
        allowed.add(raw.rstrip("0").rstrip(".") if "." in raw else raw)
    elif isinstance(obj, str):
        allowed.update(_extract_numbers(obj))
    elif isinstance(obj, dict):
        for v in obj.values():
            allowed.update(_collect_allowed_numbers(v))
    elif isinstance(obj, list):
        for item in obj:
            allowed.update(_collect_allowed_numbers(item))
    return allowed


def number_check(text: str, verdict: dict) -> bool:
    """Return True iff every number in spoken text appears in the verdict payload."""
    spoken_nums = _extract_numbers(text)
    if not spoken_nums:
        return True
    allowed = _collect_allowed_numbers(verdict)
    return spoken_nums.issubset(allowed)


def _format_spoken_dose(dose: dict) -> str:
    """Build a short spoken dose from verified numeric fields without raw 'Crop:/Target:' row text."""
    per_acre = dose.get("product_per_acre_approx")
    unit = dose.get("unit") or ""
    ai_ha = dose.get("ai_g_per_ha")
    if per_acre is not None and unit:
        return f"about {per_acre} {unit} per acre"
    if ai_ha is not None:
        return f"{ai_ha} g a.i. per hectare"
    raw_text = (dose.get("text") or "").strip()
    if raw_text.lower().startswith("crop:"):
        return ""
    return raw_text


def render_verdict_speech(lang: str, verdict: dict) -> str:
    tpl = load_templates(lang)
    status = verdict.get("status")
    ingredient = verdict.get("ingredient") or ""
    formulation = verdict.get("formulation") or ""
    crop = verdict.get("crop") or ""

    if status == "registered":
        dose = verdict.get("dose") or {}
        dose_text = _format_spoken_dose(dose)
        wait_days = verdict.get("wait_days")
        if wait_days is None:
            text = tpl["registered_unknown_wait"].format(
                ingredient=ingredient,
                formulation=formulation,
                crop=crop,
                dose_text=dose_text,
            )
        else:
            text = tpl["registered_with_wait"].format(
                ingredient=ingredient,
                formulation=formulation,
                crop=crop,
                dose_text=dose_text,
                wait_days=wait_days,
            )
    elif status == "banned":
        ref = ((verdict.get("ban") or {}).get("ref") or "").strip()
        text = tpl["banned"].format(ingredient=ingredient, ref=ref)
        if not ref:
            text = (
                text.replace("See notification .", "")
                .replace("अधिसूचना  पहा.", "")
                .replace("अधिसूचना  देखें.", "")
                .strip()
            )
    elif status == "restricted":
        ref = ((verdict.get("ban") or {}).get("ref") or "").strip()
        text = tpl["restricted"].format(ingredient=ingredient, ref=ref)
        if not ref:
            text = (
                text.replace("See notification .", "")
                .replace("अधिसूचना  पहा.", "")
                .replace("अधिसूचना  देखें.", "")
                .strip()
            )
    elif status == "not_approved":
        key = "not_for_pest" if verdict.get("reason") == "pest_not_listed" else "not_approved"
        text = tpl[key].format(ingredient=ingredient, crop=crop)
    else:
        text = tpl["unknown"]

    if not number_check(text, verdict):
        return tpl["unknown"]
    return text
