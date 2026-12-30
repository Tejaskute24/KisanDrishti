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

CROP_SYNONYMS: dict[str, str] = {
    "jowar": "sorghum",
    "bhindi": "okra",
}


def normalize_crop(name: str) -> str:
    """Return canonical lowercase crop name using approved crop synonyms."""
    cleaned = " ".join((name or "").strip().lower().split())
    return CROP_SYNONYMS.get(cleaned, cleaned)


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

    def add(
        ingredient: str, formulation: str | None, score: float, source: str
    ) -> None:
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
    """Find distinct verified aliases or known ingredients inside a full sentence (mr/hi/en).

    Matches longest terms first and removes matched text so mixtures like
    'azoxystrobin + mancozeb' return one candidate instead of their components.
    """
    norm_text = normalise(text)
    if not norm_text:
        return []

    # Strip basic trailing punctuation while keeping Devanagari and '+' intact.
    cleaned_text = normalise(
        "".join(ch if ch not in "?,.:;!()[]\"'" else " " for ch in norm_text)
    )
    # Normalize spacing around '+' so 'a+b', 'a +b', and 'a + b' match identically.
    cleaned_text = (
        " ".join(
            " + ".join(p.strip() for p in cleaned_text.split("+") if p.strip()).split()
        )
        if "+" in cleaned_text
        else cleaned_text
    )

    def _norm_term(raw: str) -> str:
        t = normalise(raw)
        if "+" in t:
            return " ".join(
                " + ".join(p.strip() for p in t.split("+") if p.strip()).split()
            )
        return t

    terms: list[tuple[int, int, str, MatchCandidate]] = []
    for a in aliases:
        term = _norm_term(a.alias)
        if not term:
            continue
        lang_prio = 0 if (lang and a.lang == lang) else 1
        score = 1.0 if lang_prio == 0 else 0.99
        terms.append(
            (
                len(term),
                -lang_prio,
                term,
                MatchCandidate(a.ingredient, a.formulation, score, "exact_alias"),
            )
        )

    for ing in known_ingredients:
        term = _norm_term(ing)
        if not term:
            continue
        terms.append(
            (len(term), -2, term, MatchCandidate(ing, None, 1.0, "exact_ingredient"))
        )

    # Longest term first; prefer same-language alias / exact ingredient on ties.
    terms.sort(key=lambda item: (item[0], item[1]), reverse=True)

    remaining = f" {cleaned_text} "
    found: dict[str, MatchCandidate] = {}
    for _, _, term, candidate in terms:
        needle = f" {term} "
        if needle in remaining:
            key = candidate.ingredient.lower()
            if key not in found:
                found[key] = candidate
            remaining = remaining.replace(needle, " ")

    return list(found.values())
