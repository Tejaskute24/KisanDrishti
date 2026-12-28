from app.matching.matcher import BrandAlias, match_product


def test_exact_alias_match_prefers_language():
    aliases = [
        BrandAlias(
            alias="karate",
            lang="en",
            ingredient="lambda-cyhalothrin",
            formulation="5% EC",
        ),
        BrandAlias(
            alias="कराटे",
            lang="mr",
            ingredient="lambda-cyhalothrin",
            formulation="5% EC",
        ),
    ]
    res = match_product("कराटे", aliases, ["lambda-cyhalothrin"], lang="mr")
    assert len(res) == 1
    assert res[0].ingredient == "lambda-cyhalothrin"
    assert res[0].source == "exact_alias"
    assert res[0].score == 1.0


def test_fuzzy_match_returns_candidate_not_auto_exact():
    res = match_product("lambdacyhalothrin", [], ["lambda-cyhalothrin"])
    assert len(res) == 1
    assert res[0].ingredient == "lambda-cyhalothrin"
    assert res[0].source == "fuzzy"


def test_unknown_product_returns_empty():
    res = match_product(
        "completelyunknownmagic", [], ["lambda-cyhalothrin", "chlorantraniliprole"]
    )
    assert res == []
