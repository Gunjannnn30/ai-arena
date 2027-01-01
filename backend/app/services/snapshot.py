from __future__ import annotations

import base64
import hashlib
import hmac
import json

from app.config import get_settings


def sign_game_snapshot(payload: dict) -> str:
    """Create a tamper-evident HMAC-SHA256 token for serverless container continuity.

    Prevents lost active games when serverless platforms (e.g., Vercel /tmp SQLite)
    route consecutive requests to different containers without a shared PostgreSQL DB.
    Session ownership is verified strictly before any rehydration.
    """
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii")
    secret = get_settings().session_secret.encode("utf-8")
    sig = hmac.new(secret, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_game_snapshot(token: str | None) -> dict | None:
    if not token or "." not in token:
        return None
    b64, sig = token.rsplit(".", 1)
    secret = get_settings().session_secret.encode("utf-8")
    expected = hmac.new(secret, b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        raw = base64.urlsafe_b64decode(b64.encode("ascii"))
        data = json.loads(raw.decode("utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None
