from app.matching.llm import closest_ingredient, suggest_ingredient

KNOWN = ["chlorantraniliprole", "mancozeb", "glyphosate"]


def test_close_spelling_is_accepted() -> None:
    assert closest_ingredient("Chlorantraniliprol", KNOWN) == "chlorantraniliprole"


def test_vague_answer_is_rejected() -> None:
    assert closest_ingredient("pesticide", KNOWN) is None
    assert closest_ingredient("", KNOWN) is None


def test_off_without_a_url() -> None:
    assert suggest_ingredient("कोराजन", KNOWN, "") is None
