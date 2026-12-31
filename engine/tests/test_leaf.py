from app.vision.leaf import decide

LABELS = ["onion|healthy", "soybean|Healthy", "soybean|Vein Necrosis"]


def _decide(probs: list[float], similarity: float = 0.9, crop: str | None = None):
    return decide(
        probs, similarity, LABELS, min_prob=0.7, min_similarity=0.5, crop=crop
    )


def test_confident_familiar_leaf_gives_candidates() -> None:
    out = _decide([0.0, 0.1, 0.9])
    assert out["state"] == "candidates"
    assert [i["condition"] for i in out["items"]] == ["Vein Necrosis", "Healthy"]


def test_unfamiliar_picture_is_not_sure() -> None:
    assert _decide([0.0, 0.0, 1.0], similarity=0.2)["state"] == "not_sure"


def test_weak_score_is_not_sure() -> None:
    assert _decide([0.2, 0.3, 0.5])["state"] == "not_sure"


def test_leaf_of_another_crop_is_not_sure() -> None:
    assert _decide([0.0, 0.1, 0.9], crop="onion")["state"] == "not_sure"
