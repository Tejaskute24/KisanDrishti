"""FastAPI engine application."""
from __future__ import annotations

import hmac
import json
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
import psycopg
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field

from app.config import Settings, get_today, load_settings
from app.rules.verdict import (
    BanRuleRecord,
    CoverageInfo,
    RegistryRowRecord,
    VerdictQuery,
    VerdictResult,
    evaluate_verdict,
)
from app.speech.provider import OffSpeechProvider, RemoteSpeechProvider, SpeechProvider
from app.templates.renderer import load_templates, render_verdict_speech
from app.vision.checks import MAX_IMAGE_BYTES, is_valid_image_magic

app = FastAPI(title="Appsolutely Engine", version="0.1.0")
settings: Settings = load_settings()


def _ok(data: Any) -> dict[str, Any]:
    return {"ok": True, "data": data}


def _err(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"ok": False, "error": {"code": code, "message": message}})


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


def _load_active_registry_data(conn: psycopg.Connection, crop: str, ingredient: str | None) -> tuple[list[RegistryRowRecord], list[BanRuleRecord], CoverageInfo]:
    rows: list[RegistryRowRecord] = []
    bans: list[BanRuleRecord] = []
    crop_complete = False
    ban_list_complete = False
    use_as_on = None
    ban_as_on = None

    with conn.cursor() as cur:
        cur.execute("select id, list_kind, as_on, ban_list_complete from registry_source where active = true")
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
                    where source_id = %s and lower(crop) = lower(%s) and lower(ingredient) = lower(%s)
                    """,
                    (use_source_id, crop, ingredient),
                )
                for r in cur.fetchall():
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
                            ingredient=r[6],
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
                where source_id = %s and lower(ingredient) = lower(%s)
                """,
                (ban_source_id, ingredient),
            )
            for b in cur.fetchall():
                bans.append(
                    BanRuleRecord(
                        id=b[0],
                        source_id=b[1],
                        source_list="CIB&RC banned",
                        source_as_on=ban_as_on,
                        ingredient=b[2],
                        crop=b[3],
                        status=b[4],
                        notification_ref=b[5],
                        effective_on=b[6],
                        note=b[7],
                        page=b[8],
                        verified_at=b[9],
                    )
                )

    return rows, bans, CoverageInfo(
        crop_complete=crop_complete,
        ban_list_complete=ban_list_complete,
        use_source_as_on=use_as_on,
        ban_source_as_on=ban_as_on,
    )


def _load_user_district(conn: psycopg.Connection, user_id: str) -> str | None:
    with conn.cursor() as cur:
        cur.execute("select district from app_user where id = %s", (str(user_id),))
        row = cur.fetchone()
    return row[0] if row and row[0] else None


def _load_alerts(conn: psycopg.Connection, district: str | None, crop: str, today_iso: str) -> list[dict[str, Any]]:
    if not district:
        return []
    with conn.cursor() as cur:
        cur.execute(
            r"""
            select kind, body, source, issued_on, valid_to, url, is_sample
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
    return [
        {
            "kind": r[0],
            "text": r[1],
            "source": r[2],
            "issued_on": r[3].isoformat() if r[3] else None,
            "valid_to": r[4].isoformat() if r[4] else None,
            "url": r[5],
            "is_sample": bool(r[6]),
        }
        for r in rows
    ]


def _load_contacts(conn: psycopg.Connection, district: str | None) -> list[dict[str, str]]:
    if not district:
        return []
    with conn.cursor() as cur:
        cur.execute(
            "select name, phone, source_url from help_contact where lower(district) = lower(%s) order by name",
            (district,),
        )
        rows = cur.fetchall()
    return [{"name": r[0], "phone": r[1], "source_url": r[2]} for r in rows]


@app.get("/health")
def health() -> dict[str, Any]:
    return _ok({
        "status": "ok",
        "speech_mode": settings.speech_mode,
        "today": get_today(settings).isoformat(),
    })


@app.get("/registry/check")
def registry_check(
    crop: str = Query(..., min_length=1),
    pest: str | None = Query(default=None),
    product: str = Query(..., min_length=1),
    formulation: str | None = Query(default=None),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    with get_conn() as conn:
        rows, bans, cov = _load_active_registry_data(conn, crop, product)
        result = evaluate_verdict(
            VerdictQuery(crop=crop, pest=pest, ingredient=product, formulation=formulation),
            rows,
            bans,
            cov,
        )
        return _ok(result.to_dict())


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

    crop = (body.crop or "").strip().lower()
    product = (body.text or "").strip().lower()
    pest = body.pest
    formulation = body.formulation

    with get_conn() as conn:
        if body.session_id:
            with conn.cursor() as cur:
                cur.execute(
                    "select slots, pending from ask_session where id = %s and user_id = %s",
                    (str(body.session_id), str(user_id)),
                )
                sess = cur.fetchone()
                if not sess:
                    raise HTTPException(status_code=404, detail="Session not found")
                slots = dict(sess[0])
                pending = sess[1]
                crop = crop or slots.get("crop", "")
                product = product or slots.get("product", "")
                pest = pest or slots.get("pest")
                formulation = formulation or slots.get("formulation")
                if pending == "pest" and body.answer:
                    pest = body.answer
                elif pending == "formulation" and body.answer:
                    formulation = body.answer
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

        if not crop:
            raise HTTPException(status_code=400, detail="crop or season_id is required")

        if not pest:
            tpl = load_templates(body.lang)
            with conn.cursor() as cur:
                expires = datetime.now(timezone.utc) + timedelta(minutes=15)
                cur.execute(
                    """
                    insert into ask_session (user_id, slots, pending, expires_at)
                    values (%s, %s::jsonb, 'pest', %s)
                    returning id
                    """,
                    (str(user_id), json.dumps({"crop": crop, "product": product}), expires),
                )
                sid = str(cur.fetchone()[0])
                conn.commit()
            return _ok({
                "type": "question",
                "session_id": sid,
                "ask": "pest",
                "prompt": tpl["ask_pest"],
                "choices": [{"id": "other_or_not_sure", "label": "Other / Not sure"}],
                "speech": {"audio_key": None},
            })

        rows, bans, cov = _load_active_registry_data(conn, crop, product or None)
        result: VerdictResult = evaluate_verdict(
            VerdictQuery(crop=crop, pest=pest, ingredient=product or None, formulation=formulation),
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
                    (str(user_id), json.dumps({"crop": crop, "product": product, "pest": pest}), expires),
                )
                sid = str(cur.fetchone()[0])
                conn.commit()
            return _ok({
                "type": "question",
                "session_id": sid,
                "ask": "formulation",
                "prompt": tpl["ask_formulation"],
                "choices": [{"id": f, "label": f} for f in result.ask_formulation_choices],
                "speech": {"audio_key": None},
            })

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
        payload["alerts"] = _load_alerts(conn, district, crop, today_iso)
        spoken_text = render_verdict_speech(body.lang, payload)

        if result.status == "unknown":
            return _ok({
                "type": "needs_human",
                "reason": result.reason,
                "heard": product,
                "verdict_id": vid,
                "contacts": _load_contacts(conn, district),
                "spoken_text": spoken_text,
                "speech": {"audio_key": None},
            })

        return _ok({
            "type": "verdict",
            "verdict": payload,
            "spoken_text": spoken_text,
            "speech": {"audio_key": None},
        })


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
            rows, bans, cov = _load_active_registry_data(conn, crop, ingredient)
            current = evaluate_verdict(
                VerdictQuery(crop=crop, pest=pest, ingredient=ingredient, formulation=formulation),
                rows,
                bans,
                cov,
            )
            changed = None
            if old_status == "registered" and current.status in ("banned", "restricted"):
                changed = "since_banned"
            elif old_status == "registered" and (current.status != old_status or current.wait_days != old_wait):
                changed = "label_changed"
            out.append({
                "verdict_id": str(vid),
                "status": current.status,
                "wait_days": current.wait_days,
                "changed": changed,
            })
    return _ok(out)


@app.post("/ask/audio")
async def ask_audio(
    audio: UploadFile = File(...),
    lang: str = Form(default="mr"),
    season_id: UUID | None = Form(default=None),
    crop: str | None = Form(default=None),
    pest: str | None = Form(default=None),
    session_id: UUID | None = Form(default=None),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    if lang not in ("mr", "hi", "en"):
        raise HTTPException(status_code=400, detail="Unsupported language")

    allowed_wav_types = {"audio/wav", "audio/x-wav", "audio/wave"}
    content_type = (audio.content_type or "").lower()
    filename = (audio.filename or "").lower()
    if content_type not in allowed_wav_types and not filename.endswith(".wav"):
        raise HTTPException(status_code=400, detail="Only WAV audio is supported right now")

    max_audio_bytes = 2 * 1024 * 1024
    audio_bytes = await audio.read(max_audio_bytes + 1)
    if len(audio_bytes) > max_audio_bytes:
        raise HTTPException(status_code=413, detail="Audio exceeds 2 MB limit")
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload")

    speech = get_speech()
    if isinstance(speech, OffSpeechProvider):
        raise HTTPException(status_code=503, detail="Speech service is off; please use typed /ask")

    try:
        transcript = await speech.transcribe(audio_bytes, lang)
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Speech service unavailable or timed out") from exc

    if not transcript.text.strip() or transcript.confidence < 0.5:
        raise HTTPException(status_code=400, detail="Audio unclear; please repeat or type your question")

    req = AskJsonRequest(
        text=transcript.text,
        lang=lang,
        season_id=season_id,
        crop=crop,
        pest=pest,
        session_id=session_id,
    )
    return ask_typed(req, user)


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
    return _ok({"candidates": []})


@app.post("/photo/crop")
async def photo_crop(
    image: UploadFile = File(...),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    data = await image.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 5 MB limit")
    if not is_valid_image_magic(data):
        raise HTTPException(status_code=400, detail="Unsupported or invalid image file")
    return _ok({"state": "not_sure", "items": []})


@app.get("/guidance")
def guidance(
    crop: str = Query(..., min_length=1),
    acres: float = Query(..., gt=0, lt=1000),
    _user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    with get_conn() as conn:
        with conn.cursor() as cur:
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
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("select audio, mime from tts_cache where key = %s", (key,))
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Audio not found")
    return Response(content=bytes(row[0]), media_type=row[1])
