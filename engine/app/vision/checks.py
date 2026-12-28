"""Image upload safety checks (size, magic bytes)."""

from __future__ import annotations

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_AUDIO_BYTES = 2 * 1024 * 1024


def is_valid_image_magic(data: bytes) -> bool:
    if len(data) < 12:
        return False
    # JPEG
    if data[:3] == b"\xff\xd8\xff":
        return True
    # PNG
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return True
    # WebP
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    return False
