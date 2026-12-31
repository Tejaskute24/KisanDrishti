"""Local CPU speech-to-text server matching RemoteSpeechProvider (/stt).

STT_BACKEND=whisper (default) or indic (AI4Bharat IndicConformer, mr and hi).
"""
from __future__ import annotations

import hmac
import math
import os
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from faster_whisper import WhisperModel

MAX_AUDIO_BYTES = 2 * 1024 * 1024
SPEECH_TOKEN = os.getenv("SPEECH_TOKEN", "")
MODEL_NAME = os.getenv("WHISPER_MODEL", "small")
BACKEND = os.getenv("STT_BACKEND", "whisper")

_model: WhisperModel | None = None
_indic = None


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    global _model, _indic
    if BACKEND == "indic":
        from indic import IndicCtc

        _indic = IndicCtc()
    else:
        _model = WhisperModel(MODEL_NAME, device="cpu", compute_type="int8")
    yield
    _model = _indic = None


app = FastAPI(title="KisanDrishti Local STT", lifespan=lifespan)


def _check_token(authorization: str | None) -> None:
    if not SPEECH_TOKEN:
        return
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    if not hmac.compare_digest(token, SPEECH_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid speech token")


@app.get("/health")
def health() -> dict[str, str]:
    name = "indic-conformer-600m" if BACKEND == "indic" else MODEL_NAME
    return {"status": "ok", "model": name, "device": "cpu"}


@app.post("/stt")
async def stt(
    audio: UploadFile = File(...),
    lang: str = Form(default="mr"),
    authorization: str | None = Header(default=None),
) -> dict[str, float | str]:
    _check_token(authorization)
    if _model is None and _indic is None:
        raise HTTPException(status_code=503, detail="STT model not loaded")

    audio_bytes = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio exceeds 2 MB limit")
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload")

    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = Path(tmp.name)

        if _indic is not None:
            text, confidence = _indic.transcribe(str(tmp_path), lang or "mr")
            return {"text": text, "confidence": round(confidence, 4)}

        segments, _info = _model.transcribe(
            str(tmp_path),
            language=lang or "mr",
            beam_size=1,
            vad_filter=True,
        )
        segs = list(segments)
        text = " ".join(s.text.strip() for s in segs if s.text.strip()).strip()
        if segs:
            avg_logprob = sum(s.avg_logprob for s in segs) / len(segs)
            confidence = max(0.0, min(1.0, math.exp(avg_logprob)))
        else:
            confidence = 0.0
        return {"text": text, "confidence": round(confidence, 4)}
    finally:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)
