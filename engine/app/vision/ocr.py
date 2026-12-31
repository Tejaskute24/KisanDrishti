"""Reads the printed text off a pesticide packet photo, on this machine.

Needs the optional packages in requirements-vision.txt. Indian labels print the
ingredient name in English, so the default Latin reader is enough to find it.
"""

from __future__ import annotations

from functools import lru_cache

# Variance of the Laplacian at 1000px wide. Sharp print scores far above this.
BLUR_LIMIT = 40.0


@lru_cache(maxsize=1)
def _engine():
    from rapidocr import RapidOCR

    return RapidOCR()


def read_packet(data: bytes) -> tuple[str, str | None]:
    """Return (text, problem). problem is 'unavailable', 'unreadable' or 'blurry'."""
    try:
        import cv2
        import numpy as np

        engine = _engine()
    except ImportError:
        return "", "unavailable"

    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return "", "unreadable"
    height, width = image.shape[:2]
    if width > 1600:
        image = cv2.resize(image, (1600, round(height * 1600 / width)))
        height, width = image.shape[:2]

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    small = cv2.resize(gray, (1000, max(1, round(height * 1000 / width))))
    if cv2.Laplacian(small, cv2.CV_64F).var() < BLUR_LIMIT:
        return "", "blurry"

    result = engine(image)
    text = " ".join(result.txts or ())
    return text, None if text.strip() else "unreadable"
