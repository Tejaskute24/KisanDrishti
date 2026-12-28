from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app, require_user
from app.speech.provider import OffSpeechProvider, TranscriptResult


def _override_user():
    return {"sub": "00000000-0000-0000-0000-000000000001", "role": "farmer"}


def test_audio_rejects_non_wav():
    app.dependency_overrides[require_user] = _override_user
    try:
        client = TestClient(app)
        resp = client.post(
            "/ask/audio",
            files={"audio": ("note.mp3", b"fake-mp3-data", "audio/mpeg")},
            data={"lang": "mr"},
        )
        assert resp.status_code == 400
    finally:
        app.dependency_overrides.clear()


def test_audio_rejects_oversized_file():
    app.dependency_overrides[require_user] = _override_user
    try:
        client = TestClient(app)
        big = b"0" * (2 * 1024 * 1024 + 1)
        resp = client.post(
            "/ask/audio",
            files={"audio": ("note.wav", big, "audio/wav")},
            data={"lang": "mr"},
        )
        assert resp.status_code == 413
    finally:
        app.dependency_overrides.clear()


def test_audio_speech_mode_off_returns_503():
    app.dependency_overrides[require_user] = _override_user
    try:
        with patch("app.main.get_speech", return_value=OffSpeechProvider()):
            client = TestClient(app)
            resp = client.post(
                "/ask/audio",
                files={"audio": ("note.wav", b"RIFFdemo", "audio/wav")},
                data={"lang": "mr"},
            )
        assert resp.status_code == 503
    finally:
        app.dependency_overrides.clear()


def test_audio_speech_timeout_returns_503():
    app.dependency_overrides[require_user] = _override_user
    try:
        fake_speech = MagicMock()
        fake_speech.transcribe = AsyncMock(side_effect=TimeoutError("timeout"))
        with patch("app.main.get_speech", return_value=fake_speech):
            client = TestClient(app)
            resp = client.post(
                "/ask/audio",
                files={"audio": ("note.wav", b"RIFFdemo", "audio/wav")},
                data={"lang": "mr"},
            )
        assert resp.status_code == 503
    finally:
        app.dependency_overrides.clear()


def test_audio_low_confidence_returns_400():
    app.dependency_overrides[require_user] = _override_user
    try:
        fake_speech = MagicMock()
        fake_speech.transcribe = AsyncMock(
            return_value=TranscriptResult(text="hello", confidence=0.2)
        )
        with patch("app.main.get_speech", return_value=fake_speech):
            client = TestClient(app)
            resp = client.post(
                "/ask/audio",
                files={"audio": ("note.wav", b"RIFFdemo", "audio/wav")},
                data={"lang": "mr"},
            )
        assert resp.status_code == 400
    finally:
        app.dependency_overrides.clear()


def test_audio_delegates_to_typed_flow_on_good_transcript():
    app.dependency_overrides[require_user] = _override_user
    try:
        fake_speech = MagicMock()
        fake_speech.transcribe = AsyncMock(
            return_value=TranscriptResult(text="lambda-cyhalothrin", confidence=0.92)
        )
        fake_typed_resp = {"ok": True, "data": {"type": "question", "ask": "pest"}}
        with (
            patch("app.main.get_speech", return_value=fake_speech),
            patch("app.main.ask_typed", return_value=fake_typed_resp) as mock_typed,
        ):
            client = TestClient(app)
            resp = client.post(
                "/ask/audio",
                files={"audio": ("note.wav", b"RIFFdemo", "audio/wav")},
                data={"lang": "mr", "crop": "soybean"},
            )
        assert resp.status_code == 200
        assert resp.json() == fake_typed_resp
        mock_typed.assert_called_once()
    finally:
        app.dependency_overrides.clear()
