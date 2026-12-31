"""Local CPU service: which listed ingredient does a Marathi or Hindi word mean?

Uses BharatGen Param2-Embedding (accept its terms on Hugging Face first). It only
proposes; the engine asks the farmer yes or no.

    uvicorn names_server:app --port 8200

Then start the engine with NAMES_URL=http://127.0.0.1:8200
"""

from __future__ import annotations

import os
import pathlib
import re
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import AsyncIterator

from fastapi import FastAPI
from pydantic import BaseModel, Field

MODEL = "bharatgenai/Param2-Embedding-1.4B"
QUERY = "Retrieve text based on user query: "
# Measured on 92 Marathi spellings inside a question: 83 right, 2 wrong, 7 no
# answer. 2 of 10 ordinary questions also got a suggestion. The farmer is always
# asked yes or no.
MIN_SCORE = 0.3
MIN_LEAD = 0.05
MAX_WORDS = 12

# Listed names change rarely and take minutes to embed on a CPU, so they are kept.
CACHE = pathlib.Path(os.environ.get("NAMES_CACHE") or "names_cache.pt")

_model = None
_tokenizer = None
_names: dict = {}


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    global _model, _tokenizer
    import torch
    from transformers import AutoModel, AutoTokenizer

    _tokenizer = AutoTokenizer.from_pretrained(MODEL, trust_remote_code=True)
    _model = AutoModel.from_pretrained(
        MODEL, trust_remote_code=True, dtype=torch.float32
    ).eval()
    if CACHE.is_file():
        _names.update(torch.load(CACHE, weights_only=True))
    yield
    _model = _tokenizer = None


app = FastAPI(title="KisanDrishti name matching", lifespan=lifespan)


@lru_cache(maxsize=4096)
def _embed(text: str, prompt: str = ""):
    import torch

    start = _tokenizer(prompt, add_special_tokens=False).input_ids if prompt else []
    ids = torch.tensor(
        [[_tokenizer.bos_token_id]
         + start
         + _tokenizer(text, add_special_tokens=False).input_ids]
    )
    with torch.no_grad():
        out = _model(
            ids, torch.ones_like(ids), pool_start=torch.tensor([1 + len(start)])
        )
    return out.pooler_output[0]


def candidate_words(text: str) -> list[str]:
    """Words of the question that could name a product (Devanagari, four or more)."""
    words = re.split(r"[\s,.?!;:()\[\]\"']+", text)
    words = [w for w in words if w and re.search(r"[ऀ-ॿ]", w)][:MAX_WORDS]
    # Pairs too, for names said in two words such as "क्विझालोफॉप इथाइल".
    pairs = [f"{a} {b}" for a, b in zip(words, words[1:]) if len(a) >= 4]
    return [w for w in words if len(w) >= 4] + pairs


class Ask(BaseModel):
    text: str = Field(max_length=300)
    names: list[str] = Field(min_length=2, max_length=1000)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL}


@app.post("/suggest")
def suggest(body: Ask) -> dict[str, object]:
    import torch

    new = [n for n in body.names if n not in _names]
    for name in new:
        _names[name] = _embed(name).clone()
    if new:
        torch.save(_names, CACHE)
    docs = torch.stack([_names[n] for n in body.names])
    best: tuple[float, float, str] | None = None
    for word in candidate_words(body.text):
        scores = docs @ _embed(word, QUERY)
        top = torch.topk(scores, 2)
        lead = float(top.values[0] - top.values[1])
        score = float(top.values[0])
        if score >= MIN_SCORE and lead >= MIN_LEAD:
            if best is None or lead > best[0]:
                best = (lead, score, body.names[int(top.indices[0])])
    if best is None:
        return {"name": None}
    return {"name": best[2], "lead": round(best[0], 3), "score": round(best[1], 3)}
