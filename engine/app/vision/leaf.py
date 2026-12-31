"""Leaf photo check: a short list of candidates, or "not sure".

Needs the files written by app.scripts.train_leaf. Without them every photo is
"not_sure". A result is a hint to show a KVK officer. It never leads to a
pesticide suggestion.
"""

from __future__ import annotations

import io
import json
import os
import pathlib
from functools import lru_cache
from typing import Any

MODEL_DIR = pathlib.Path(
    os.environ.get("LEAF_MODEL_DIR")
    or pathlib.Path(__file__).resolve().parents[3] / "data" / "models" / "leaf"
)
NOT_SURE: dict[str, Any] = {"state": "not_sure", "items": []}


def preprocess(data: bytes) -> Any:
    """Image bytes to the 1x3x224x224 array the backbone expects."""
    import numpy as np
    from PIL import Image, ImageOps

    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    scale = 256 / min(img.size)
    img = img.resize(
        (max(256, round(img.width * scale)), max(256, round(img.height * scale))),
        Image.Resampling.BICUBIC,
    )
    left, top = (img.width - 224) // 2, (img.height - 224) // 2
    arr = np.asarray(img.crop((left, top, left + 224, top + 224)), dtype=np.float32)
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    return ((arr / 255.0 - mean) / std).transpose(2, 0, 1)[None]


@lru_cache(maxsize=1)
def _load() -> tuple[Any, Any, dict[str, Any]] | None:
    try:
        import numpy as np
        import onnxruntime as ort

        meta = json.loads((MODEL_DIR / "meta.json").read_text(encoding="utf-8"))
        head = np.load(MODEL_DIR / "head.npz")
        session = ort.InferenceSession(
            str(MODEL_DIR / "backbone.onnx"), providers=["CPUExecutionProvider"]
        )
        return session, {k: head[k] for k in head.files}, meta
    except (ImportError, FileNotFoundError):
        return None


def decide(
    probs: list[float],
    similarity: float,
    labels: list[str],
    *,
    min_prob: float,
    min_similarity: float,
    crop: str | None = None,
) -> dict[str, Any]:
    """Pure decision: refuse unfamiliar pictures, weak scores and the wrong crop."""
    ranked = sorted(zip(labels, probs), key=lambda p: p[1], reverse=True)
    best_label, best = ranked[0]
    if similarity < min_similarity or best < min_prob:
        return dict(NOT_SURE)
    if crop and best_label.split("|")[0] != crop.lower():
        return dict(NOT_SURE)
    items = [
        {"crop": lab.split("|")[0], "condition": lab.split("|")[1], "score": round(p, 2)}
        for lab, p in ranked[:3]
        if p >= 0.05 and lab.split("|")[0] == best_label.split("|")[0]
    ]
    return {"state": "candidates", "items": items}


def classify_leaf(data: bytes, crop: str | None = None) -> dict[str, Any]:
    loaded = _load()
    if loaded is None:
        return dict(NOT_SURE)
    import numpy as np

    session, head, meta = loaded
    try:
        x = preprocess(data)
    except (OSError, ValueError):
        return dict(NOT_SURE)
    feat = session.run(None, {session.get_inputs()[0].name: x})[0][0]
    feat = feat / (np.linalg.norm(feat) + 1e-9)
    logits = head["coef"] @ feat + head["intercept"]
    probs = np.exp(logits - logits.max())
    probs = probs / probs.sum()
    similarity = float((head["bank"] @ feat).max())
    return decide(
        [float(p) for p in probs],
        similarity,
        meta["labels"],
        min_prob=meta["min_prob"],
        min_similarity=meta["min_similarity"],
        crop=crop,
    )
