"""Product and alias matching using exact brand_map lookup and edit distance.

No near match is ever auto-accepted: candidates are always returned for
explicit yes/no confirmation by the farmer.
"""
from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from difflib import SequenceMatcher


@dataclass(frozen=True)
class BrandAlias:
    alias: str
    lang: str
    ingredient: str
    formulation: str | None = None


@dataclass(frozen=True)
class MatchCandidate:
    ingredient: str
    formulation: str | None
    score: float
    source: str  # "exact_alias" | "exact_ingredient" | "fuzzy"


_CANONICAL_SPELLINGS: dict[str, str] = {
    "chlorpyriphos": "chlorpyrifos",
}


def canonical_ingredient(name: str) -> str:
    """Return canonical lowercase ingredient name with normalized '+' spacing."""
    cleaned = " ".join((name or "").strip().lower().split())
    if "+" in cleaned:
        parts = [p.strip() for p in cleaned.split("+") if p.strip()]
        cleaned = " + ".join(_CANONICAL_SPELLINGS.get(p, p) for p in parts)
        return cleaned
    return _CANONICAL_SPELLINGS.get(cleaned, cleaned)


def normalise(text: str) -> str:
    return " ".join(text.strip().lower().replace("-", " ").split())


def match_product(
    query: str,
    aliases: Iterable[BrandAlias],
    known_ingredients: Iterable[str],
    *,
    lang: str | None = None,
    min_fuzzy_score: float = 0.72,
    max_candidates: int = 3,
) -> list[MatchCandidate]:
    norm_q = normalise(query)
    if not norm_q:
        return []

    seen: set[tuple[str, str | None]] = set()
    candidates: list[MatchCandidate] = []

    def add(ingredient: str, formulation: str | None, score: float, source: str) -> None:
        key = (ingredient.lower(), formulation.lower() if formulation else None)
        if key in seen:
            return
        seen.add(key)
        candidates.append(
            MatchCandidate(
                ingredient=ingredient,
                formulation=formulation,
                score=round(score, 4),
                source=source,
            )
        )

    alias_list = list(aliases)
    ing_list = list(known_ingredients)

    # 1. Exact alias match (prefer same language first)
    for a in alias_list:
        if lang and a.lang != lang:
            continue
        if normalise(a.alias) == norm_q:
            add(a.ingredient, a.formulation, 1.0, "exact_alias")
    for a in alias_list:
        if normalise(a.alias) == norm_q:
            add(a.ingredient, a.formulation, 0.99, "exact_alias")

    # 2. Exact ingredient match
    for ing in ing_list:
        if normalise(ing) == norm_q:
            add(ing, None, 1.0, "exact_ingredient")

    if candidates:
        return candidates[:max_candidates]

    # 3. Fuzzy edit-ratio candidates (never auto-accepted without confirmation)
    scored: list[tuple[float, str, str | None]] = []
    for a in alias_list:
        ratio = SequenceMatcher(None, norm_q, normalise(a.alias)).ratio()
        if ratio >= min_fuzzy_score:
            scored.append((ratio, a.ingredient, a.formulation))
    for ing in ing_list:
        ratio = SequenceMatcher(None, norm_q, normalise(ing)).ratio()
        if ratio >= min_fuzzy_score:
            scored.append((ratio, ing, None))

    scored.sort(key=lambda item: item[0], reverse=True)
    for score, ing, form in scored:
        add(ing, form, score, "fuzzy")
        if len(candidates) >= max_candidates:
            break

    return candidates


def extract_products_from_text(
    text: str,
    aliases: Iterable[BrandAlias],
    known_ingredients: Iterable[str],
    *,
    lang: str | None = None,
) -> list[MatchCandidate]:
    """Find distinct verified aliases or known ingredients inside a full sentence (mr/hi/en)."""
    norm_text = normalise(text)
    if not norm_text:
        return []

    found: dict[str, MatchCandidate] = {}

    def _contains_term(haystack: str, needle: str) -> bool:
        if not needle:
            return False
        # Pad with spaces so both Latin and Devanagari phrases match whole tokens safely.
        return f" {needle} " in f" {haystack} "

    alias_list = list(aliases)
    # Strip basic trailing punctuation while keeping Devanagari characters intact.
    cleaned_text = normalise("".join(ch if ch not in "?,.:;!()[]\"'" else " " for ch in norm_text))

    for a in alias_list:
        if lang and a.lang != lang:
            continue
        term = normalise(a.alias)
        if _contains_term(cleaned_text, term) and a.ingredient.lower() not in found:
            found[a.ingredient.lower()] = MatchCandidate(
                ingredient=a.ingredient,
                formulation=a.formulation,
                score=1.0,
                source="exact_alias",
            )

    for a in alias_list:
        term = normalise(a.alias)
        if _contains_term(cleaned_text, term) and a.ingredient.lower() not in found:
            found[a.ingredient.lower()] = MatchCandidate(
                ingredient=a.ingredient,
                formulation=a.formulation,
                score=0.99,
                source="exact_alias",
            )

    for ing in known_ingredients:
        term = normalise(ing)
        if _contains_term(cleaned_text, term) and ing.lower() not in found:
            found[ing.lower()] = MatchCandidate(
                ingredient=ing,
                formulation=None,
                score=1.0,
                source="exact_ingredient",
            )

    return list(found.values())
