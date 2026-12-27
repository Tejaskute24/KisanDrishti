"""Product and alias matching using exact brand_map lookup and edit distance.

No near match is ever auto-accepted: candidates are always returned for
explicit yes/no confirmation by the farmer.
"""
from __future__ import annotations

from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Iterable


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
