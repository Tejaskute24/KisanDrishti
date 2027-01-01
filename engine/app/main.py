"""FastAPI engine application."""

from __future__ import annotations

import hmac
import json
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
import psycopg
from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    UploadFile,
)
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field

from app.config import Settings, get_today, load_settings
from app.matching.llm import suggest_ingredient
from app.matching.matcher import (
    BrandAlias,
    canonical_ingredient,
    extract_crops,
    extract_products_from_text,
    match_product,
    normalize_crop,
)
from app.rules.verdict import (
    BanRuleRecord,
    CoverageInfo,
    RegistryRowRecord,
    VerdictQuery,
    VerdictResult,
    evaluate_verdict,
    split_pests,
)
from app.speech.provider import (
    OffSpeechProvider,
    RemoteSpeechProvider,
    SpeechProvider,
    tts_cache_key,
)
from app.templates.renderer import load_templates, render_verdict_speech
from app.vision.checks import MAX_IMAGE_BYTES, is_valid_image_magic
from app.vision.leaf import classify_leaf
from app.vision.ocr import read_packet

app = FastAPI(title="Appsolutely Engine", version="0.1.0")
settings: Settings = load_settings()

_allowed_origins = [o.strip() for o in settings.web_origin.split(",") if o.strip()]
if _allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )


_YES_WORDS = {"yes", "हो", "होय", "हां", "हाँ"}
_NO_WORDS = {"no", "नाही", "नहीं"}


def _parse_yes_no(answer: str | None) -> str | None:
    if not answer:
        return None
    cleaned = "".join(
        ch for ch in answer.strip().lower() if ch not in "?,.:;!()[]\"' "
    ).strip()
    if cleaned in _YES_WORDS:
        return "yes"
    if cleaned in _NO_WORDS:
        return "no"
    return None


_DISCOVERY_MARKERS = (
    "what pest",
    "which pest",
    "what pesticide",
    "which pesticide",
    "what spray",
    "which spray",
    "what product",
    "which product",
    "what to use",
    "what should i use",
    "what to spray",
    "what should i spray",
    "कोणते औषध",
    "कोणती कीड",
    "कशासाठी औषध",
    "कौन सी दवा",
    "कौन सा कीटनाशक",
    "क्या छिड़कें",
)


def _is_product_discovery_question(text: str) -> bool:
    low = " ".join((text or "").strip().lower().split())
    return any(marker in low for marker in _DISCOVERY_MARKERS)


def _confirm_prompt(lang: str, candidate: str) -> tuple[str, list[dict[str, str]]]:
    if lang == "mr":
        return f"तुम्हाला {candidate} म्हणायचे आहे का?", [
            {"id": "yes", "label": "हो"},
            {"id": "no", "label": "नाही"},
        ]
    if lang == "hi":
        return f"क्या आपका मतलब {candidate} है?", [
            {"id": "yes", "label": "हाँ"},
            {"id": "no", "label": "नहीं"},
        ]
    return f"Did you mean {candidate}?", [
        {"id": "yes", "label": "Yes"},
        {"id": "no", "label": "No"},
    ]


def _spoken_crop(text: str) -> str | None:
    """The crop the farmer named, which wins over the field's crop."""
    crops = extract_crops(text)
    if len(crops) > 1:
        raise HTTPException(status_code=400, detail="Please ask about one crop at a time")
    return crops[0] if crops else None


def _ok(data: Any) -> dict[str, Any]:
    return {"ok": True, "data": data}


def _err(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"ok": False, "error": {"code": code, "message": message}},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Any, exc: HTTPException) -> JSONResponse:
    code = "INTERNAL"
    if exc.status_code == 400:
        code = "VALIDATION"
    elif exc.status_code == 401:
        code = "UNAUTHENTICATED"
    elif exc.status_code == 403:
        code = "FORBIDDEN"
    elif exc.status_code == 404:
        code = "NOT_FOUND"
    elif exc.status_code == 413:
        code = "TOO_LARGE"
    elif exc.status_code == 503:
        code = "SPEECH_UNAVAILABLE"
    return _err(exc.status_code, code, str(exc.detail))


def get_speech() -> SpeechProvider:
    if settings.speech_mode == "remote" and settings.speech_url:
        return RemoteSpeechProvider(settings.speech_url, settings.speech_token)
    return OffSpeechProvider()


def _speech_ref(
    conn: psycopg.Connection, lang: str, text: str
) -> dict[str, str | None]:
    """Key of pre generated audio for this exact sentence, when there is one."""
    key = tts_cache_key(lang, text)
    try:
        with conn.cursor() as cur:
            cur.execute("select 1 from tts_cache where key = %s", (key,))
            found = cur.fetchone() is not None
    except psycopg.Error:
        found = False
    return {"audio_key": key if found else None}


def get_conn() -> psycopg.Connection:
    if not settings.database_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL is not configured")
    return psycopg.connect(settings.database_url)


def require_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    if not settings.jwt_public_key:
        raise HTTPException(status_code=503, detail="JWT_PUBLIC_KEY is not configured")
    try:
        import base64

        pub_pem = base64.b64decode(settings.jwt_public_key)
        from cryptography.hazmat.primitives.serialization import load_pem_public_key

        pub_key = load_pem_public_key(pub_pem)
        payload = jwt.decode(token, pub_key, algorithms=["EdDSA"])
        return payload
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid token") from exc


def require_internal(x_internal_token: str | None = Header(default=None)) -> None:
    if not settings.internal_token or not x_internal_token:
        raise HTTPException(status_code=401, detail="Missing internal token")
    if not hmac.compare_digest(x_internal_token, settings.internal_token):
        raise HTTPException(status_code=401, detail="Invalid internal token")


def _load_active_registry_data(
    conn: psycopg.Connection, crop: str, ingredient: str | None
) -> tuple[list[RegistryRowRecord], list[BanRuleRecord], CoverageInfo]:
    rows: list[RegistryRowRecord] = []
    bans: list[BanRuleRecord] = []
    crop_complete = False
    ban_list_complete = False
    use_as_on = None
    ban_as_on = None

    with conn.cursor() as cur:
        cur.execute(
            "select id, list_kind, as_on, ban_list_complete from registry_source where active = true"
        )
        sources = cur.fetchall()
        use_source_id = None
        ban_source_id = None
        for sid, kind, as_on, bcomp in sources:
            if kind == "use":
                use_source_id = sid
                use_as_on = as_on
            elif kind == "banned":
                ban_source_id = sid
                ban_as_on = as_on
                ban_list_complete = bool(bcomp)

        if use_source_id is not None:
            cur.execute(
                "select complete from crop_coverage where source_id = %s and lower(crop) = lower(%s)",
                (use_source_id, crop),
            )
            cov = cur.fetchone()
            crop_complete = bool(cov[0]) if cov else False

            if ingredient:
                cur.execute(
                    """
                    select id, source_id, page, row_no, crop, pest, ingredient, formulation,
                           percent, dose_ai_g_per_ha, dose_product_per_ha, dose_product_unit,
                           dose_text, wait_days, verified_at
                    from registry_row
                    where source_id = %s and lower(crop) = lower(%s)
                    """,
                    (use_source_id, crop),
                )
                wanted = canonical_ingredient(ingredient)
                for r in cur.fetchall():
                    if canonical_ingredient(r[6]) != wanted:
                        continue
                    rows.append(
                        RegistryRowRecord(
                            id=r[0],
                            source_id=r[1],
                            source_list="CIB&RC use",
                            source_as_on=use_as_on,
                            page=r[2],
                            row_no=r[3],
                            crop=r[4],
                            pest=r[5],
                            ingredient=ingredient,
                            formulation=r[7],
                            percent=r[8],
                            dose_ai_g_per_ha=r[9],
                            dose_product_per_ha=r[10],
                            dose_product_unit=r[11],
                            dose_text=r[12],
                            wait_days=r[13],
                            verified_at=r[14],
                        )
                    )

        if ban_source_id is not None and ingredient:
            cur.execute(
                """
                select id, source_id, ingredient, crop, status, notification_ref,
                       effective_on, note, page, verified_at
                from ban_rule
                where source_id = %s
                """,
                (ban_source_id,),
            )
            wanted_ban = canonical_ingredient(ingredient)
            for b in cur.fetchall():
                bans.append(
                    BanRuleRecord(
                        id=b[0],
                        source_id=b[1],
                        source_list="CIB&RC banned",
                        source_as_on=ban_as_on,
                        ingredient=ingredient
                        if canonical_ingredient(b[2]) == wanted_ban
                        else canonical_ingredient(b[2]),
                        crop=b[3],
                        status=b[4],
                        notification_ref=b[5],
                        effective_on=b[6],
                        note=b[7],
                        page=b[8],
                        verified_at=b[9],
                    )
                )

    return (
        rows,
        bans,
        CoverageInfo(
            crop_complete=crop_complete,
            ban_list_complete=ban_list_complete,
            use_source_as_on=use_as_on,
            ban_source_as_on=ban_as_on,
        ),
    )


def _load_user_district(conn: psycopg.Connection, user_id: str) -> str | None:
    with conn.cursor() as cur:
        cur.execute("select district from app_user where id = %s", (str(user_id),))
        row = cur.fetchone()
    return row[0] if row and row[0] else None


def _load_alerts(
    conn: psycopg.Connection,
    district: str | None,
    crop: str,
    today_iso: str,
    lang: str = "en",
) -> list[dict[str, Any]]:
    if not district:
        return []
    with conn.cursor() as cur:
        cur.execute(
            r"""
            select kind, body, source, issued_on, valid_to, url, is_sample, district, crop, pest
            from bulletin
            where lower(district) = lower(%s)
              and (crop is null or trim(regexp_replace(lower(crop), '\s*\(.*\)\s*$', '')) = lower(%s))
              and issued_on >= (%s::date - 7)
              and (valid_to is null or valid_to >= %s::date)
            order by issued_on desc
            """,
            (district, crop, today_iso, today_iso),
        )
        rows = cur.fetchall()
    out: list[dict[str, Any]] = []
    for r in rows:
        raw_body = r[1]
        if isinstance(raw_body, dict):
            body_text = str(raw_body.get(lang) or raw_body.get("en") or "")
        else:
            body_text = str(raw_body or "")
        out.append(
            {
                "kind": r[0],
                "body": body_text,
                "source": r[2],
                "issued_on": r[3].isoformat() if r[3] else None,
                "valid_to": r[4].isoformat() if r[4] else None,
                "url": r[5],
                "is_sample": bool(r[6]),
                "district": r[7],
                "crop": r[8],
                "pest": r[9],
            }
        )
    return out


def _load_contacts(
    conn: psycopg.Connection, district: str | None
) -> list[dict[str, str]]:
    if not district:
        return []
    with conn.cursor() as cur:
        cur.execute(
            "select name, phone, source_url from help_contact where lower(district) = lower(%s) order by name",
            (district,),
        )
        rows = cur.fetchall()
    return [{"name": r[0], "phone": r[1], "source_url": r[2]} for r in rows]


def _load_aliases_and_ingredients(
    conn: psycopg.Connection,
) -> tuple[list[BrandAlias], list[str]]:
    aliases: list[BrandAlias] = []
    ingredients: set[str] = set()
    with conn.cursor() as cur:
        cur.execute("select alias, lang, ingredient, formulation from brand_map")
        for alias, lang, ing, form in cur.fetchall():
            aliases.append(
                BrandAlias(alias=alias, lang=lang, ingredient=ing, formulation=form)
            )
        cur.execute(
            """
            select distinct lower(rr.ingredient)
            from registry_row rr
            join registry_source rs on rs.id = rr.source_id
            where rs.active = true and rr.verified_at is not null
            """
        )
        for (ing,) in cur.fetchall():
            if ing:
                ingredients.add(canonical_ingredient(ing))
        cur.execute(
            """
            select distinct lower(br.ingredient)
            from ban_rule br
            join registry_source rs on rs.id = br.source_id
            where rs.active = true and br.verified_at is not null
            """
        )
        for (ing,) in cur.fetchall():
            if ing:
                ingredients.add(canonical_ingredient(ing))
    return aliases, sorted(ingredients)


def _load_crop_pests(
    conn: psycopg.Connection, crop: str, ingredient: str | None = None
) -> list[str]:
    """Pests listed on this crop, narrowed to one ingredient when it has rows."""
    wanted = canonical_ingredient(ingredient) if ingredient else None
    pests: set[str] = set()
    own: set[str] = set()
    with conn.cursor() as cur:
        cur.execute(
            """
            select distinct rr.pest, rr.ingredient
            from registry_row rr
            join registry_source rs on rs.id = rr.source_id
            where rs.active = true and rr.verified_at is not null and lower(rr.crop) = lower(%s)
            """,
            (crop,),
        )
        for pest_cell, row_ingredient in cur.fetchall():
            for p in split_pests(pest_cell):
                pests.add(p)
                if wanted and canonical_ingredient(row_ingredient) == wanted:
                    own.add(p)
    pests = own or pests
    return sorted(pests)


@app.get("/health")
def health() -> dict[str, Any]:
    return _ok(
        {
            "status": "ok",
            "speech_mode": settings.speech_mode,
            "today": get_today(settings).isoformat(),
        }
    )


@app.get("/registry/coverage")
def registry_coverage(
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    """Return crops covered by the active 'use' registry source."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select c.crop, s.as_on
                from crop_coverage c
                join registry_source s on s.id = c.source_id
                where s.list_kind = 'use' and s.active = true and c.complete = true
                order by c.crop
                """
            )
            rows = cur.fetchall()
    crops = [str(r[0]).lower() for r in rows]
    as_on = rows[0][1].isoformat() if rows and rows[0][1] else None
    return _ok({"crops": crops, "as_on": as_on})


@app.get("/registry/check")
def registry_check(
    crop: str = Query(..., min_length=1),
    pest: str | None = Query(default=None),
    product: str = Query(..., min_length=1),
    formulation: str | None = Query(default=None),
    lang: str = Query(default="en", pattern="^(mr|hi|en)$"),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    crop = _spoken_crop(product) or normalize_crop(crop)
    with get_conn() as conn:
        aliases, known_ingredients = _load_aliases_and_ingredients(conn)
        in_text = extract_products_from_text(
            product, aliases, known_ingredients, lang=lang
        )
        canonical: str | None = None
        if len(in_text) == 1:
            canonical = in_text[0].ingredient
            formulation = formulation or in_text[0].formulation
        elif len(in_text) == 0:
            matches = match_product(product, aliases, known_ingredients, lang=lang)
            if matches and matches[0].source in ("exact_alias", "exact_ingredient"):
                canonical = matches[0].ingredient
                formulation = formulation or matches[0].formulation
        rows, bans, cov = _load_active_registry_data(conn, crop, canonical)
        result = evaluate_verdict(
            VerdictQuery(
                crop=crop, pest=pest, ingredient=canonical, formulation=formulation
            ),
            rows,
            bans,
            cov,
        )
        return _ok(result.to_dict())


@app.get("/registry/options")
def registry_options(
    crop: str = Query(..., min_length=1),
    product: str = Query(..., min_length=1),
    lang: str = Query(default="en", pattern="^(mr|hi|en)$"),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    """Return verified listed pests and formulations for one crop + product."""
    crop = _spoken_crop(product) or normalize_crop(crop)
    with get_conn() as conn:
        aliases, known_ingredients = _load_aliases_and_ingredients(conn)
        in_text = extract_products_from_text(
            product, aliases, known_ingredients, lang=lang
        )
        canonical: str | None = None
        if len(in_text) == 1:
            canonical = in_text[0].ingredient
        elif len(in_text) == 0:
            matches = match_product(product, aliases, known_ingredients, lang=lang)
            if matches and matches[0].source in ("exact_alias", "exact_ingredient"):
                canonical = matches[0].ingredient

        if not canonical:
            return _ok({"ingredient": None, "pests": [], "formulations": []})

        wanted = canonical_ingredient(canonical)
        pests_set: set[str] = set()
        forms_set: set[str] = set()
        with conn.cursor() as cur:
            cur.execute(
                """
                select distinct rr.pest, rr.formulation, rr.ingredient
                from registry_row rr
                join registry_source rs on rs.id = rr.source_id
                where rs.active = true and rs.list_kind = 'use'
                  and rr.verified_at is not null
                  and lower(rr.crop) = lower(%s)
                """,
                (crop,),
            )
            for pest_cell, form_cell, row_ing in cur.fetchall():
                if canonical_ingredient(row_ing) != wanted:
                    continue
                for p in split_pests(pest_cell):
                    pests_set.add(p)
                if form_cell:
                    forms_set.add(str(form_cell).strip())

        return _ok(
            {
                "ingredient": canonical,
                "pests": sorted(pests_set),
                "formulations": sorted(forms_set),
            }
        )


@app.get("/registry/by-pest")
def registry_by_pest(
    crop: str = Query(..., min_length=1),
    pest: str = Query(..., min_length=1),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    """Neutral lookup: list verified CIB&RC-registered products for a crop + exact pest.

    Does not rank or recommend a 'best' product. Excludes banned or crop-restricted ingredients.
    """
    crop = normalize_crop(crop)
    wanted_pest = pest.strip().lower()
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "select id, list_kind, as_on from registry_source where active = true"
        )
        use_source_id = None
        use_as_on = None
        ban_source_id = None
        for sid, kind, as_on in cur.fetchall():
            if kind == "use":
                use_source_id = sid
                use_as_on = as_on
            elif kind == "banned":
                ban_source_id = sid

        if use_source_id is None:
            return _ok({"crop": crop, "pest": wanted_pest, "items": []})

        blocked: set[str] = set()
        if ban_source_id is not None:
            cur.execute(
                """
                select ingredient, crop from ban_rule
                where source_id = %s and verified_at is not null
                  and status in ('banned', 'restricted')
                """,
                (ban_source_id,),
            )
            for b_ing, b_crop in cur.fetchall():
                if b_crop is None or normalize_crop(b_crop) == crop:
                    blocked.add(canonical_ingredient(b_ing))

        cur.execute(
            """
            select ingredient, formulation, pest, dose_text, wait_days, page, row_no
            from registry_row
            where source_id = %s and verified_at is not null and lower(crop) = lower(%s)
            order by lower(ingredient), lower(formulation)
            """,
            (use_source_id, crop),
        )
        items: list[dict[str, Any]] = []
        seen: set[tuple[str, str]] = set()
        for ing, form, pest_cell, dose_text, wait_days, page, row_no in cur.fetchall():
            if wanted_pest not in split_pests(pest_cell):
                continue
            canon = canonical_ingredient(ing)
            if canon in blocked:
                continue
            key = (canon, str(form).strip().lower())
            if key in seen:
                continue
            seen.add(key)
            items.append(
                {
                    "ingredient": canon,
                    "formulation": form,
                    "dose_text": dose_text,
                    "wait_days": wait_days,
                    "source": {
                        "list": "CIB&RC use",
                        "as_on": use_as_on.isoformat() if use_as_on else None,
                        "page": page,
                        "row": row_no,
                    },
                }
            )

        return _ok({"crop": crop, "pest": wanted_pest, "items": items})


class AskJsonRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str | None = None
    lang: str = Field(default="mr", pattern="^(mr|hi|en)$")
    season_id: UUID | None = None
    crop: str | None = None
    pest: str | None = None
    formulation: str | None = None
    session_id: UUID | None = None
    answer: str | None = None


@app.post("/ask")
def ask_typed(
    body: AskJsonRequest,
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    user_id = user.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token subject")

    product = (body.text or "").strip().lower()
    spoken = None if body.session_id else _spoken_crop(product)
    crop = spoken or normalize_crop(body.crop or "")
    pest = body.pest
    formulation = body.formulation

    with get_conn() as conn:
        if body.session_id:
            with conn.cursor() as cur:
                cur.execute(
                    "select slots, pending, expires_at from ask_session where id = %s and user_id = %s",
                    (str(body.session_id), str(user_id)),
                )
                sess = cur.fetchone()
                if not sess:
                    raise HTTPException(status_code=404, detail="Session not found")
                slots = dict(sess[0])
                pending = sess[1]
                expires_at = sess[2]
                if expires_at is not None:
                    now_utc = datetime.now(timezone.utc)
                    exp = (
                        expires_at
                        if expires_at.tzinfo
                        else expires_at.replace(tzinfo=timezone.utc)
                    )
                    if exp < now_utc:
                        raise HTTPException(
                            status_code=400,
                            detail="Session expired; please start a new question",
                        )
                # The session remembers the crop the question was about.
                crop = slots.get("crop", "") or crop
                product = slots.get("product", "") or product
                pest = pest or slots.get("pest")
                formulation = formulation or slots.get("formulation")
                if pending == "pest" and body.answer:
                    pest = body.answer
                elif pending == "formulation" and body.answer:
                    formulation = body.answer
                elif pending == "confirm" and body.answer:
                    yn = _parse_yes_no(body.answer)
                    if yn == "yes":
                        product = slots.get("candidate", product)
                    elif yn == "no":
                        return _ok(
                            {
                                "type": "question",
                                "session_id": str(body.session_id),
                                "ask": "packet_photo",
                                "prompt": load_templates(body.lang).get(
                                    "ask_packet_photo",
                                    "Please take a photo of the packet.",
                                ),
                                "choices": [{"id": "skip", "label": "Skip"}],
                                "speech": {"audio_key": None},
                            }
                        )
                    else:
                        cand = slots.get("candidate", product)
                        prompt, choices = _confirm_prompt(body.lang, cand)
                        return _ok(
                            {
                                "type": "question",
                                "session_id": str(body.session_id),
                                "ask": "confirm",
                                "prompt": prompt,
                                "choices": choices,
                                "speech": {"audio_key": None},
                            }
                        )
        elif body.season_id and not crop:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    select cs.crop from crop_season cs
                    join field f on f.id = cs.field_id
                    where cs.id = %s and f.user_id = %s
                    """,
                    (str(body.season_id), str(user_id)),
                )
                row = cur.fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Season not found")
                crop = row[0]

        # Resolve raw user text against brand_map & active known ingredients.
        canonical_product: str | None = None
        if not crop:
            if product:
                aliases, known_ingredients = _load_aliases_and_ingredients(conn)
                in_text = extract_products_from_text(
                    product, aliases, known_ingredients, lang=body.lang
                )
                if len(in_text) == 1:
                    canonical_product = in_text[0].ingredient
                elif len(in_text) == 0:
                    matches = match_product(
                        product, aliases, known_ingredients, lang=body.lang
                    )
                    if matches and matches[0].source in (
                        "exact_alias",
                        "exact_ingredient",
                    ):
                        canonical_product = matches[0].ingredient
                if canonical_product:
                    _, pre_bans, pre_cov = _load_active_registry_data(
                        conn, "", canonical_product
                    )
                    pre_result = evaluate_verdict(
                        VerdictQuery(
                            crop="",
                            pest=None,
                            ingredient=canonical_product,
                            formulation=formulation,
                        ),
                        [],
                        pre_bans,
                        pre_cov,
                    )
                    if pre_result.status == "banned":
                        with conn.cursor() as cur:
                            source_as_on = (
                                pre_result.source.get("as_on")
                                if pre_result.source
                                else None
                            )
                            cur.execute(
                                """
                                insert into verdict (user_id, status, reason, crop, pest, ingredient, formulation,
                                                     registry_row_id, ban_rule_id, wait_days, source_as_on)
                                values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                                returning id
                                """,
                                (
                                    str(user_id),
                                    pre_result.status,
                                    pre_result.reason,
                                    pre_result.crop,
                                    pre_result.pest,
                                    pre_result.ingredient,
                                    pre_result.formulation,
                                    pre_result.registry_row_id,
                                    pre_result.ban_rule_id,
                                    pre_result.wait_days,
                                    source_as_on,
                                ),
                            )
                            vid = str(cur.fetchone()[0])
                            conn.commit()
                        payload = pre_result.to_dict()
                        payload["id"] = vid
                        payload["alerts"] = []
                        spoken_text = render_verdict_speech(body.lang, payload)
                        return _ok(
                            {
                                "type": "verdict",
                                "verdict": payload,
                                "spoken_text": spoken_text,
                                "speech": {"audio_key": None},
                            }
                        )
            raise HTTPException(status_code=400, detail="crop or season_id is required")
        if product:
            aliases, known_ingredients = _load_aliases_and_ingredients(conn)
            in_text = extract_products_from_text(
                product, aliases, known_ingredients, lang=body.lang
            )
            if len(in_text) >= 2:
                tpl = load_templates(body.lang)
                return _ok(
                    {
                        "type": "question",
                        "session_id": str(body.session_id) if body.session_id else None,
                        "ask": "product",
                        "notice": "tank_mix_not_checked",
                        "prompt": tpl.get(
                            "two_products",
                            "Tank mix compatibility is not checked. Please pick one product.",
                        ),
                        "choices": [
                            {"id": c.ingredient, "label": c.ingredient} for c in in_text
                        ],
                        "speech": {"audio_key": None},
                    }
                )
            if len(in_text) == 1:
                canonical_product = in_text[0].ingredient
                formulation = formulation or in_text[0].formulation
            elif _is_product_discovery_question(product):
                crop_pests = _load_crop_pests(conn, crop)
                if crop_pests:
                    tpl = load_templates(body.lang)
                    choices = [
                        {"id": p, "label": p} for p in crop_pests[:20]
                    ] + [{"id": "other_or_not_sure", "label": "Other / Not sure"}]
                    return _ok(
                        {
                            "type": "question",
                            "session_id": str(body.session_id) if body.session_id else None,
                            "ask": "pest",
                            "crop": crop,
                            "prompt": tpl.get("which_pest", "Which pest are you targeting?"),
                            "choices": choices,
                            "speech": {"audio_key": None},
                        }
                    )
                contacts = _load_contacts(conn, _load_user_district(conn, str(user_id)))
                return _ok(
                    {
                        "type": "needs_human",
                        "reason": "crop_not_covered",
                        "heard": crop,
                        "contacts": contacts,
                        "verdict_id": None,
                        "spoken_text": f"No verified pesticide label rows are loaded for {crop} yet. Please check with your local KVK.",
                        "speech": {"audio_key": None},
                    }
                )
            else:
                matches = match_product(
                    product, aliases, known_ingredients, lang=body.lang
                )
                if matches and matches[0].source in ("exact_alias", "exact_ingredient"):
                    canonical_product = matches[0].ingredient
                    formulation = formulation or matches[0].formulation
                elif not body.session_id and (
                    cand := matches[0].ingredient
                    if matches
                    else suggest_ingredient(
                        product,
                        known_ingredients,
                        settings.llm_url,
                        settings.names_url,
                    )
                ):
                    with conn.cursor() as cur:
                        expires = datetime.now(timezone.utc) + timedelta(minutes=15)
                        cur.execute(
                            """
                            insert into ask_session (user_id, slots, pending, expires_at)
                            values (%s, %s::jsonb, 'confirm', %s)
                            returning id
                            """,
                            (
                                str(user_id),
                                json.dumps(
                                    {
                                        "crop": crop,
                                        "product": product,
                                        "candidate": cand,
                                        "pest": pest,
                                        "formulation": formulation,
                                    }
                                ),
                                expires,
                            ),
                        )
                        sid = str(cur.fetchone()[0])
                        conn.commit()
                    prompt, choices = _confirm_prompt(body.lang, cand)
                    return _ok(
                        {
                            "type": "question",
                            "session_id": sid,
                            "ask": "confirm",
                            "prompt": prompt,
                            "choices": choices,
                            "speech": {"audio_key": None},
                        }
                    )

        if not pest:
            # Part 1.1: Warn about banned or restricted products immediately
            # before asking for pest or formulation.
            if canonical_product:
                pre_rows, pre_bans, pre_cov = _load_active_registry_data(
                    conn, crop, canonical_product
                )
                pre_result = evaluate_verdict(
                    VerdictQuery(
                        crop=crop,
                        pest=None,
                        ingredient=canonical_product,
                        formulation=formulation,
                    ),
                    pre_rows,
                    pre_bans,
                    pre_cov,
                )
                if pre_result.status in ("banned", "restricted"):
                    with conn.cursor() as cur:
                        source_as_on = (
                            pre_result.source.get("as_on") if pre_result.source else None
                        )
                        cur.execute(
                            """
                            insert into verdict (user_id, status, reason, crop, pest, ingredient, formulation,
                                                 registry_row_id, ban_rule_id, wait_days, source_as_on)
                            values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                            returning id
                            """,
                            (
                                str(user_id),
                                pre_result.status,
                                pre_result.reason,
                                pre_result.crop,
                                pre_result.pest,
                                pre_result.ingredient,
                                pre_result.formulation,
                                pre_result.registry_row_id,
                                pre_result.ban_rule_id,
                                pre_result.wait_days,
                                source_as_on,
                            ),
                        )
                        vid = str(cur.fetchone()[0])
                        conn.commit()
                    district = _load_user_district(conn, str(user_id))
                    today_iso = get_today(settings).isoformat()
                    payload = pre_result.to_dict()
                    payload["id"] = vid
                    payload["alerts"] = _load_alerts(conn, district, crop, today_iso, body.lang)
                    spoken_text = render_verdict_speech(body.lang, payload)
                    return _ok(
                        {
                            "type": "verdict",
                            "verdict": payload,
                            "spoken_text": spoken_text,
                            "speech": _speech_ref(conn, body.lang, spoken_text),
                        }
                    )

            tpl = load_templates(body.lang)
            crop_pests = _load_crop_pests(conn, crop, canonical_product)
            choices = [{"id": p, "label": p} for p in crop_pests]
            choices.append({"id": "other_or_not_sure", "label": "Other / Not sure"})
            with conn.cursor() as cur:
                expires = datetime.now(timezone.utc) + timedelta(minutes=15)
                cur.execute(
                    """
                    insert into ask_session (user_id, slots, pending, expires_at)
                    values (%s, %s::jsonb, 'pest', %s)
                    returning id
                    """,
                    (
                        str(user_id),
                        json.dumps(
                            {"crop": crop, "product": canonical_product or product}
                        ),
                        expires,
                    ),
                )
                sid = str(cur.fetchone()[0])
                conn.commit()
            return _ok(
                {
                    "type": "question",
                    "session_id": sid,
                    "ask": "pest",
                    "crop": crop,
                    "prompt": tpl["ask_pest"],
                    "choices": choices,
                    "speech": {"audio_key": None},
                }
            )

        rows, bans, cov = _load_active_registry_data(conn, crop, canonical_product)
        result: VerdictResult = evaluate_verdict(
            VerdictQuery(
                crop=crop,
                pest=pest,
                ingredient=canonical_product,
                formulation=formulation,
            ),
            rows,
            bans,
            cov,
        )

        if result.ask_formulation_choices:
            tpl = load_templates(body.lang)
            with conn.cursor() as cur:
                expires = datetime.now(timezone.utc) + timedelta(minutes=15)
                cur.execute(
                    """
                    insert into ask_session (user_id, slots, pending, expires_at)
                    values (%s, %s::jsonb, 'formulation', %s)
                    returning id
                    """,
                    (
                        str(user_id),
                        json.dumps({"crop": crop, "product": product, "pest": pest}),
                        expires,
                    ),
                )
                sid = str(cur.fetchone()[0])
                conn.commit()
            return _ok(
                {
                    "type": "question",
                    "session_id": sid,
                    "ask": "formulation",
                    "prompt": tpl["ask_formulation"],
                    "choices": [
                        {"id": f, "label": f} for f in result.ask_formulation_choices
                    ],
                    "speech": {"audio_key": None},
                }
            )

        # Persist verdict (including unknown for "I already sprayed this")
        with conn.cursor() as cur:
            source_as_on = result.source.get("as_on") if result.source else None
            cur.execute(
                """
                insert into verdict (user_id, status, reason, crop, pest, ingredient, formulation,
                                     registry_row_id, ban_rule_id, wait_days, source_as_on)
                values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                returning id
                """,
                (
                    str(user_id),
                    result.status,
                    result.reason,
                    result.crop,
                    result.pest,
                    result.ingredient,
                    result.formulation,
                    result.registry_row_id,
                    result.ban_rule_id,
                    result.wait_days,
                    source_as_on,
                ),
            )
            vid = str(cur.fetchone()[0])
            conn.commit()

        district = _load_user_district(conn, str(user_id))
        today_iso = get_today(settings).isoformat()
        payload = result.to_dict()
        payload["id"] = vid
        payload["alerts"] = _load_alerts(conn, district, crop, today_iso, body.lang)
        spoken_text = render_verdict_speech(body.lang, payload)

        if result.status == "unknown":
            return _ok(
                {
                    "type": "needs_human",
                    "reason": result.reason,
                    "heard": product,
                    "verdict_id": vid,
                    "contacts": _load_contacts(conn, district),
                    "spoken_text": spoken_text,
                    "speech": _speech_ref(conn, body.lang, spoken_text),
                }
            )

        return _ok(
            {
                "type": "verdict",
                "verdict": payload,
                "spoken_text": spoken_text,
                "speech": _speech_ref(conn, body.lang, spoken_text),
            }
        )


class RevalidateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    verdict_ids: list[UUID] = Field(default_factory=list)


@app.post("/internal/revalidate")
def revalidate(
    body: RevalidateRequest,
    _internal: None = Depends(require_internal),
) -> dict[str, Any]:
    out: list[dict[str, Any]] = []
    if not body.verdict_ids:
        return _ok(out)

    with get_conn() as conn:
        for vid in body.verdict_ids:
            with conn.cursor() as cur:
                cur.execute(
                    "select id, status, crop, pest, ingredient, formulation, wait_days from verdict where id = %s",
                    (str(vid),),
                )
                row = cur.fetchone()
            if not row:
                continue
            _, old_status, crop, pest, ingredient, formulation, old_wait = row
            crop = normalize_crop(crop)
            rows, bans, cov = _load_active_registry_data(conn, crop, ingredient)
            current = evaluate_verdict(
                VerdictQuery(
                    crop=crop, pest=pest, ingredient=ingredient, formulation=formulation
                ),
                rows,
                bans,
                cov,
            )
            changed = None
            if old_status == "registered" and current.status in (
                "banned",
                "restricted",
            ):
                changed = "since_banned"
            elif old_status == "registered" and (
                current.status != old_status or current.wait_days != old_wait
            ):
                changed = "label_changed"
            out.append(
                {
                    "verdict_id": str(vid),
                    "status": current.status,
                    "wait_days": current.wait_days,
                    "changed": changed,
                }
            )
    return _ok(out)


@app.post("/ask/audio")
async def ask_audio(
    audio: UploadFile = File(...),
    lang: str = Form(default="mr"),
    season_id: UUID | None = Form(default=None),
    crop: str | None = Form(default=None),
    pest: str | None = Form(default=None),
    formulation: str | None = Form(default=None),
    session_id: UUID | None = Form(default=None),
    answer: str | None = Form(default=None),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    if lang not in ("mr", "hi", "en"):
        raise HTTPException(status_code=400, detail="Unsupported language")

    allowed_wav_types = {"audio/wav", "audio/x-wav", "audio/wave"}
    content_type = (audio.content_type or "").lower()
    filename = (audio.filename or "").lower()
    if content_type not in allowed_wav_types and not filename.endswith(".wav"):
        raise HTTPException(
            status_code=400, detail="Only WAV audio is supported right now"
        )

    max_audio_bytes = 2 * 1024 * 1024
    audio_bytes = await audio.read(max_audio_bytes + 1)
    if len(audio_bytes) > max_audio_bytes:
        raise HTTPException(status_code=413, detail="Audio exceeds 2 MB limit")
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload")

    speech = get_speech()
    if isinstance(speech, OffSpeechProvider):
        raise HTTPException(
            status_code=503, detail="Speech service is off; please use typed /ask"
        )

    try:
        transcript = await speech.transcribe(audio_bytes, lang)
    except Exception as exc:
        raise HTTPException(
            status_code=503, detail="Speech service unavailable or timed out"
        ) from exc

    if not transcript.text.strip() or transcript.confidence < 0.5:
        raise HTTPException(
            status_code=400, detail="Audio unclear; please repeat or type your question"
        )

    req = AskJsonRequest(
        text=None if session_id else transcript.text,
        lang=lang,
        season_id=season_id,
        crop=crop,
        pest=pest,
        formulation=formulation,
        session_id=session_id,
        answer=answer or (transcript.text if session_id else None),
    )
    return await run_in_threadpool(ask_typed, req, user)


@app.post("/photo/packet")
async def photo_packet(
    image: UploadFile = File(...),
    session_id: str | None = Form(default=None),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    _ = session_id
    data = await image.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 5 MB limit")
    if not is_valid_image_magic(data):
        raise HTTPException(status_code=400, detail="Unsupported or invalid image file")
    text, problem = await run_in_threadpool(read_packet, data)
    if problem:
        return _ok({"candidates": [], "problem": problem})
    candidates = await run_in_threadpool(_packet_candidates, text)
    return _ok({"candidates": candidates, "problem": None if candidates else "no_match"})


def _packet_candidates(text: str) -> list[dict[str, Any]]:
    """Listed products named in the packet text. The farmer confirms before any check."""
    with get_conn() as conn:
        aliases, known = _load_aliases_and_ingredients(conn)
    found = extract_products_from_text(text, aliases, known)
    return [{"ingredient": c.ingredient, "formulation": c.formulation} for c in found[:3]]


@app.post("/photo/crop")
async def photo_crop(
    image: UploadFile = File(...),
    crop: str | None = Form(default=None),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    data = await image.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 5 MB limit")
    if not is_valid_image_magic(data):
        raise HTTPException(status_code=400, detail="Unsupported or invalid image file")
    return _ok(await run_in_threadpool(classify_leaf, data, crop))


@app.get("/guidance")
def guidance(
    crop: str = Query(..., min_length=1),
    acres: float = Query(..., gt=0, lt=1000),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
                select name, qty_per_acre, unit, source_name, page, url
                from guidance
                where lower(crop) = lower(%s) and verified_at is not null
                order by name
                """,
            (crop,),
        )
        rows = cur.fetchall()
    if not rows:
        return _ok({"found": False, "items": []})
    items = [
        {
            "name": r[0],
            "qty_per_acre": float(r[1]),
            "acres": acres,
            "qty_total": round(float(r[1]) * acres, 2),
            "unit": r[2],
            "source_name": r[3],
            "page": r[4],
            "url": r[5],
        }
        for r in rows
    ]
    return _ok({"found": True, "items": items})


@app.get("/audio/{key}")
def get_audio(key: str, _user: dict[str, Any] = Depends(require_user)) -> Response:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("select audio, mime from tts_cache where key = %s", (key,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Audio not found")
    return Response(content=bytes(row[0]), media_type=row[1])
