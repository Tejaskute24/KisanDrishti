"""Make Marathi or Hindi answer audio in advance with Indic Parler-TTS.

CPU synthesis takes far too long to run while a farmer waits, so fixed answer
sentences are generated once and stored in the engine's tts_cache table. The
engine returns their key with the answer; anything not stored is read aloud by
the browser voice.

    python tts_pregenerate.py --file sentences.tsv --lang mr

Each line is "answer sentence<TAB>what to say". The first part is exactly what
the engine returns; the second is plain Devanagari without figures, because the
model garbles digits and English words. Numbers stay on the answer card.

Needs requirements-tts.txt and access to ai4bharat/indic-parler-tts.
DATABASE_URL comes from the environment.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import os
import pathlib
import re
import time
import wave

MODEL = "ai4bharat/indic-parler-tts"
VOICES = {
    "mr": "Sunita speaks Marathi slowly and clearly, very close recording, "
    "no background noise.",
    "hi": "Divya speaks Hindi slowly and clearly, very close recording, "
    "no background noise.",
}


def cache_key(lang: str, text: str, voice: str = "default") -> str:
    """Same as app.speech.provider.tts_cache_key in the engine."""
    return hashlib.sha256(f"{lang}|{text}|{voice}".encode()).hexdigest()


def speakable(text: str) -> bool:
    """No Latin letters and no figures in any script."""
    return bool(text) and not re.search(r"[A-Za-z0-9०-९]", text)


def to_wav(samples: object, rate: int) -> bytes:
    import numpy as np

    pcm = (np.clip(samples, -1.0, 1.0) * 32767).astype(np.int16)
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(pcm.tobytes())
    return buffer.getvalue()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", type=pathlib.Path, required=True)
    parser.add_argument("--lang", choices=sorted(VOICES), default="mr")
    args = parser.parse_args()

    import psycopg
    import torch
    from parler_tts import ParlerTTSForConditionalGeneration
    from transformers import AutoTokenizer

    lines = args.file.read_text(encoding="utf-8").splitlines()
    sentences = []
    for line in lines:
        if not line.strip():
            continue
        answer, _, say = line.partition("\t")
        say = say.strip() or answer.strip()
        if speakable(say):
            sentences.append((answer.strip(), say))
        else:
            print("skipped, has figures or English:", say[:60])

    model = ParlerTTSForConditionalGeneration.from_pretrained(MODEL).eval()
    tokenizer = AutoTokenizer.from_pretrained(MODEL)
    style = AutoTokenizer.from_pretrained(model.config.text_encoder._name_or_path)
    description = style(VOICES[args.lang], return_tensors="pt")

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        for answer, text in sentences:
            key = cache_key(args.lang, answer)
            if conn.execute(
                "select 1 from tts_cache where key = %s", (key,)
            ).fetchone():
                print("already stored:", text[:60])
                continue
            start = time.time()
            prompt = tokenizer(text, return_tensors="pt")
            with torch.no_grad():
                audio = model.generate(
                    input_ids=description.input_ids,
                    attention_mask=description.attention_mask,
                    prompt_input_ids=prompt.input_ids,
                    prompt_attention_mask=prompt.attention_mask,
                )
            samples = audio.cpu().numpy().squeeze()
            rate = model.config.sampling_rate
            conn.execute(
                "insert into tts_cache (key, audio) values (%s, %s)",
                (key, to_wav(samples, rate)),
            )
            conn.commit()
            print(
                f"{len(samples) / rate:.1f}s of speech in "
                f"{time.time() - start:.0f}s: {text[:60]}"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
