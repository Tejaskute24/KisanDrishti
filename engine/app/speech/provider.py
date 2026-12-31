"""Speech provider interface with `off` and `remote` implementations."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass

import httpx


@dataclass(frozen=True)
class TranscriptResult:
    text: str
    confidence: float


class SpeechProvider:
    async def transcribe(self, audio_bytes: bytes, lang: str) -> TranscriptResult:
        raise NotImplementedError

    async def synthesise(
        self, text: str, lang: str, voice: str = "default"
    ) -> bytes | None:
        raise NotImplementedError


def tts_cache_key(lang: str, text: str, voice: str = "default") -> str:
    return hashlib.sha256(f"{lang}|{text}|{voice}".encode()).hexdigest()


class OffSpeechProvider(SpeechProvider):
    async def transcribe(self, audio_bytes: bytes, lang: str) -> TranscriptResult:
        return TranscriptResult(text="", confidence=0.0)

    async def synthesise(
        self, text: str, lang: str, voice: str = "default"
    ) -> bytes | None:
        return None


class RemoteSpeechProvider(SpeechProvider):
    def __init__(
        self, speech_url: str, speech_token: str, timeout_s: float = 30.0
    ) -> None:
        self.speech_url = speech_url.rstrip("/")
        self.speech_token = speech_token
        self.timeout_s = timeout_s

    async def transcribe(self, audio_bytes: bytes, lang: str) -> TranscriptResult:
        headers = (
            {"Authorization": f"Bearer {self.speech_token}"}
            if self.speech_token
            else {}
        )
        async with httpx.AsyncClient(timeout=self.timeout_s) as client:
            resp = await client.post(
                f"{self.speech_url}/stt",
                headers=headers,
                files={"audio": ("audio.wav", audio_bytes, "audio/wav")},
                data={"lang": lang},
            )
            resp.raise_for_status()
            data = resp.json()
            return TranscriptResult(
                text=str(data.get("text", "")),
                confidence=float(data.get("confidence", 0.0)),
            )

    async def synthesise(
        self, text: str, lang: str, voice: str = "default"
    ) -> bytes | None:
        headers = (
            {"Authorization": f"Bearer {self.speech_token}"}
            if self.speech_token
            else {}
        )
        async with httpx.AsyncClient(timeout=self.timeout_s) as client:
            resp = await client.post(
                f"{self.speech_url}/tts",
                headers=headers,
                json={"text": text, "lang": lang, "voice": voice},
            )
            resp.raise_for_status()
            return resp.content
