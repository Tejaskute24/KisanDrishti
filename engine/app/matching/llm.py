"""Ask a small local model (Qwen3 through Ollama) which pesticide was named.

Used only when aliases and edit distance find nothing. The answer is accepted
only if it is close to an ingredient we already hold, and the farmer is still
asked yes or no. It never supplies a number or a verdict.
"""

from __future__ import annotations

import json
import os
from collections.abc import Iterable
from difflib import SequenceMatcher

import httpx

MODEL = os.environ.get("LLM_MODEL", "qwen3:1.7b")
# At 0.8 it had no wrong matches on 92 Marathi spellings; at 0.72 it had one.
MIN_RATIO = 0.8
PROMPT = (
    "The question names a pesticide, perhaps in Devanagari. Write that "
    "pesticide's common chemical name in English letters. If none is named, "
    "return an empty string."
)


def closest_ingredient(guess: str, known: Iterable[str]) -> str | None:
    guess = " ".join(guess.lower().split())
    if not guess:
        return None
    scored = [(SequenceMatcher(None, guess, k.lower()).ratio(), k) for k in known]
    if not scored:
        return None
    ratio, best = max(scored)
    return best if ratio >= MIN_RATIO else None


def ask_names_service(text: str, known: list[str], url: str) -> str | None:
    """Param2 matching, served by speech_local/names_server.py."""
    if not url or len(known) < 2:
        return None
    try:
        resp = httpx.post(
            f"{url.rstrip('/')}/suggest",
            json={"text": text, "names": known},
            timeout=20.0,
        )
        resp.raise_for_status()
        name = resp.json().get("name")
    except (httpx.HTTPError, ValueError):
        return None
    return name if name in known else None


def suggest_ingredient(
    text: str, known: Iterable[str], url: str, names_url: str = ""
) -> str | None:
    known = sorted(set(known))
    if found := ask_names_service(text, known, names_url):
        return found
    if not url:
        return None
    body = {
        "model": MODEL,
        "stream": False,
        "think": False,
        "options": {"temperature": 0},
        "format": {
            "type": "object",
            "properties": {"english_name": {"type": "string"}},
            "required": ["english_name"],
        },
        "messages": [
            {"role": "system", "content": PROMPT},
            {"role": "user", "content": text},
        ],
    }
    try:
        resp = httpx.post(f"{url.rstrip('/')}/api/chat", json=body, timeout=20.0)
        resp.raise_for_status()
        guess = json.loads(resp.json()["message"]["content"])["english_name"]
    except (httpx.HTTPError, KeyError, TypeError, ValueError):
        return None
    return closest_ingredient(str(guess), known)
