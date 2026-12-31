"""Engine configuration loader."""

from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KOLKATA = ZoneInfo("Asia/Kolkata")


def _load_dotenv_if_present() -> None:
    for candidate in (Path(__file__).resolve().parents[2] / ".env", Path(".env")):
        if candidate.is_file():
            for raw in candidate.read_text(encoding="utf-8").splitlines():
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())
            break


@dataclass(frozen=True)
class Settings:
    database_url: str
    internal_token: str
    jwt_public_key: str
    speech_mode: str
    speech_url: str
    speech_token: str
    llm_url: str
    names_url: str
    demo_mode: bool
    demo_today: str | None
    web_origin: str


def load_settings() -> Settings:
    _load_dotenv_if_present()
    speech_mode = os.getenv("SPEECH_MODE", "off").strip().lower()
    if speech_mode not in ("off", "remote"):
        speech_mode = "off"
    return Settings(
        database_url=os.getenv("DATABASE_URL", ""),
        internal_token=os.getenv("INTERNAL_TOKEN", ""),
        jwt_public_key=os.getenv("JWT_PUBLIC_KEY", ""),
        speech_mode=speech_mode,
        speech_url=os.getenv("SPEECH_URL", ""),
        speech_token=os.getenv("SPEECH_TOKEN", ""),
        llm_url=os.getenv("LLM_URL", ""),
        names_url=os.getenv("NAMES_URL", ""),
        demo_mode=os.getenv("DEMO_MODE", "false").lower() == "true",
        demo_today=os.getenv("DEMO_TODAY") or None,
        web_origin=os.getenv("WEB_ORIGIN", "http://localhost:3000").strip(),
    )


def get_today(settings: Settings) -> date:
    if settings.demo_mode and settings.demo_today:
        return date.fromisoformat(settings.demo_today)
    return datetime.now(KOLKATA).date()
