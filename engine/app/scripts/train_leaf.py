"""Train the leaf photo check from two open (CC BY 4.0) image sets.

Frozen MobileNetV3 features plus logistic regression, CPU only. Needs torch,
timm, scikit-learn, pyarrow and onnx (not needed to run the engine).

    python -m app.scripts.train_leaf --soybean <dir> --onion <dir>

soybean: huggingface.co/datasets/Project-AgML/soybean_leaf_disease_classification
onion:   huggingface.co/datasets/rajutester233/COLD_onion_leaf_disease_classification
"""

from __future__ import annotations

import argparse
import io
import json
import pathlib

import numpy as np
import pyarrow.parquet as pq

from app.vision.leaf import MODEL_DIR, preprocess

# Classes left out: soybean root pictures (10) and onion purple blotch (18).
MIN_IMAGES = 50


def read_parquet_dir(root: pathlib.Path, crop: str) -> list[tuple[bytes, str]]:
    """(image bytes, "crop|condition") from the raw parquet files under root."""
    files = sorted(p for p in root.rglob("*.parquet") if "aug" not in str(p).lower())
    out: list[tuple[bytes, str]] = []
    for path in files:
        table = pq.read_table(path)
        meta = json.loads(table.schema.metadata[b"huggingface"])
        names = meta["info"]["features"]["label"]["names"]
        for image, label in zip(
            table["image"].to_pylist(), table["label"].to_pylist()
        ):
            out.append((image["bytes"], f"{crop}|{names[label]}"))
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--soybean", type=pathlib.Path, required=True)
    parser.add_argument("--onion", type=pathlib.Path, required=True)
    args = parser.parse_args()

    import timm
    import torch
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import classification_report
    from sklearn.model_selection import train_test_split

    model = timm.create_model(
        "mobilenetv3_large_100.ra_in1k", pretrained=True, num_classes=0
    ).eval()

    rows = read_parquet_dir(args.soybean, "soybean") + read_parquet_dir(
        args.onion, "onion"
    )
    counts: dict[str, int] = {}
    for _, label in rows:
        counts[label] = counts.get(label, 0) + 1
    print("images per class:", counts)
    labels = sorted(k for k, v in counts.items() if v >= MIN_IMAGES)
    rows = [r for r in rows if r[1] in labels]

    feats, ys = [], []
    with torch.no_grad():
        for start in range(0, len(rows), 32):
            batch = rows[start : start + 32]
            x = torch.from_numpy(np.concatenate([preprocess(b) for b, _ in batch]))
            feats.append(model(x).numpy())
            ys += [labels.index(lab) for _, lab in batch]
            print(f"\rfeatures {len(ys)}/{len(rows)}", end="", flush=True)
    print()
    x_all = np.concatenate(feats)
    x_all /= np.linalg.norm(x_all, axis=1, keepdims=True) + 1e-9
    y_all = np.array(ys)

    x_tr, x_te, y_tr, y_te = train_test_split(
        x_all, y_all, test_size=0.2, stratify=y_all, random_state=7
    )
    clf = LogisticRegression(C=30.0, max_iter=4000, class_weight="balanced")
    clf.fit(x_tr, y_tr)
    probs = clf.predict_proba(x_te)
    pred = probs.argmax(axis=1)
    similarity = (x_te @ x_tr.T).max(axis=1)

    min_prob = 0.7
    min_similarity = float(np.percentile(similarity, 2))
    accepted = (probs.max(axis=1) >= min_prob) & (similarity >= min_similarity)
    report = {
        "held_out_images": int(len(y_te)),
        "accuracy_all": round(float((pred == y_te).mean()), 3),
        "answered_share": round(float(accepted.mean()), 3),
        "accuracy_when_answered": round(
            float((pred == y_te)[accepted].mean()), 3
        ),
        "note": "Held out images come from the same two datasets as training, "
        "so this overstates how it will do on a farmer's phone.",
    }
    print(classification_report(y_te, pred, target_names=labels))
    print(report)

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        (torch.zeros(1, 3, 224, 224),),
        str(MODEL_DIR / "backbone.onnx"),
        input_names=["image"],
        output_names=["features"],
        dynamo=False,
    )
    np.savez(
        MODEL_DIR / "head.npz",
        coef=clf.coef_.astype(np.float32),
        intercept=clf.intercept_.astype(np.float32),
        bank=x_tr.astype(np.float32),
    )
    meta = {
        "labels": labels,
        "min_prob": min_prob,
        "min_similarity": min_similarity,
        "report": report,
    }
    buffer = io.StringIO()
    json.dump(meta, buffer, indent=2)
    (MODEL_DIR / "meta.json").write_text(buffer.getvalue(), encoding="utf-8")
    print(f"saved to {MODEL_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
