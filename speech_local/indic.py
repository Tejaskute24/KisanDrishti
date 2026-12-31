"""AI4Bharat IndicConformer speech to text on CPU, CTC decoding.

Loads the model's weight files directly, so none of the repository's Python runs.
The model is gated: accept its terms on Hugging Face and sign in first.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from faster_whisper.audio import decode_audio
from huggingface_hub import snapshot_download

REPO = "ai4bharat/indic-conformer-600m-multilingual"
REVISION = "2a77d305038dfc502fd9464e7d028b90381976cb"
BLANK = 256


class IndicCtc:
    def __init__(self) -> None:
        assets = Path(
            snapshot_download(REPO, revision=REVISION, allow_patterns=["assets/*"],
                              ignore_patterns=["assets/joint*", "assets/rnnt*"])
        ) / "assets"
        providers = ["CPUExecutionProvider"]
        self.preprocessor = torch.jit.load(str(assets / "preprocessor.ts"), map_location="cpu")
        self.encoder = ort.InferenceSession(str(assets / "encoder.onnx"), providers=providers)
        self.decoder = ort.InferenceSession(str(assets / "ctc_decoder.onnx"), providers=providers)
        self.vocab = json.loads((assets / "vocab.json").read_text(encoding="utf-8"))
        self.masks = json.loads((assets / "language_masks.json").read_text(encoding="utf-8"))

    def transcribe(self, path: str, lang: str) -> tuple[str, float]:
        """Return (text, confidence). lang is 'mr', 'hi' or another listed code."""
        wav = torch.from_numpy(decode_audio(path, sampling_rate=16000)).unsqueeze(0)
        with torch.no_grad():
            signal, length = self.preprocessor(
                input_signal=wav, length=torch.tensor([wav.shape[-1]])
            )
        encoded = self.encoder.run(
            ["outputs"], {"audio_signal": signal.numpy(), "length": length.numpy()}
        )[0]
        logits = self.decoder.run(["logprobs"], {"encoder_output": encoded})[0]
        probs = torch.from_numpy(logits[0][:, self.masks[lang]]).softmax(dim=-1)
        best, ids = probs.max(dim=-1)
        spoken = ids != BLANK
        tokens = [i for i in torch.unique_consecutive(ids).tolist() if i != BLANK]
        text = "".join(self.vocab[lang][i] for i in tokens).replace("▁", " ").strip()
        confidence = float(np.mean(best[spoken].numpy())) if bool(spoken.any()) else 0.0
        return text, confidence
