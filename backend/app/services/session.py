from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import Request, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.entities import DemoSession

SESSION_COOKIE_NAME = "ai_arena_sid"
CSRF_COOKIE_NAME = "ai_arena_csrf"
SESSION_HEADER_NAME = "X-Arena-Session"


def _hash_token(raw: str) -> str:
    secret = get_settings().session_secret.encode("utf-8")
    return hmac.new(secret, raw.encode("utf-8"), hashlib.sha256).hexdigest()


def cleanup_expired_sessions(db: Session) -> int:
    now = datetime.now(UTC)
    stmt = delete(DemoSession).where(DemoSession.expires_at < now)
    res = db.execute(stmt)
    db.commit()
    return int(res.rowcount or 0)


def get_or_create_session(request: Request, response: Response, db: Session) -> DemoSession:
    settings = get_settings()
    raw_token = request.cookies.get(SESSION_COOKIE_NAME) or request.headers.get(SESSION_HEADER_NAME)
    now = datetime.now(UTC)

    if raw_token and len(raw_token) >= 16:
        token_hash = _hash_token(raw_token)
        existing = db.scalar(select(DemoSession).where(DemoSession.token_hash == token_hash))
        if existing and existing.expires_at.replace(tzinfo=UTC) > now:
            existing.last_seen_at = now
            db.commit()
            _ensure_csrf_cookie(request, response)
            return existing

    # Mint a new isolated anonymous demo session
    new_token = secrets.token_urlsafe(32)
    expires_at = now + timedelta(hours=settings.session_retention_hours)
    session = DemoSession(
        token_hash=_hash_token(new_token),
        expires_at=expires_at,
        last_seen_at=now,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=new_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_retention_hours * 3600,
        path="/",
    )
    _ensure_csrf_cookie(request, response)
    return session


def get_optional_session(request: Request, db: Session) -> DemoSession | None:
    raw_token = request.cookies.get(SESSION_COOKIE_NAME) or request.headers.get(SESSION_HEADER_NAME)
    if not raw_token or len(raw_token) < 16:
        return None
    token_hash = _hash_token(raw_token)
    now = datetime.now(UTC)
    existing = db.scalar(select(DemoSession).where(DemoSession.token_hash == token_hash))
    if existing and existing.expires_at.replace(tzinfo=UTC) > now:
        return existing
    return None


def _ensure_csrf_cookie(request: Request, response: Response) -> str:
    existing = request.cookies.get(CSRF_COOKIE_NAME)
    if existing and len(existing) >= 16:
        return existing
    settings = get_settings()
    token = secrets.token_urlsafe(24)
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_retention_hours * 3600,
        path="/",
    )
    return token
