"""Phase 4 regression tests for spoken dose formatting and missing notification_ref."""

from __future__ import annotations

from app.templates.renderer import number_check, render_verdict_speech


def test_spoken_dose_omits_raw_crop_target_text() -> None:
    verdict = {
        "status": "registered",
        "ingredient": "lambda-cyhalothrin",
        "formulation": "4.9% CS",
        "crop": "soybean",
        "dose": {
            "text": "Crop: soybean. Target: Stem fly, semilooper. Product: Lambda-cyhalothrin 04.90% CS.",
            "ai_g_per_ha": 15,
            "product_per_acre_approx": 124,
            "unit": "ml",
        },
        "wait_days": 31,
        "ban": None,
    }
    text = render_verdict_speech("en", verdict)
    assert "Crop:" not in text
    assert "Target:" not in text
    assert "124" in text
    assert "31" in text
    assert number_check(text, verdict)


def test_banned_without_ref_omits_empty_notification_sentence() -> None:
    verdict = {
        "status": "banned",
        "ingredient": "paraquat dichloride",
        "crop": "soybean",
        "ban": {"ref": None, "note": "Banned"},
    }
    text = render_verdict_speech("en", verdict)
    assert "See notification ." not in text
    assert "paraquat dichloride" in text
