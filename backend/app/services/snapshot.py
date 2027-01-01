from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time

from app.config import get_settings

SNAPSHOT_VERSION = 2
DEFAULT_TTL_SECONDS = 72 * 3600  # 72 hours


def sign_game_snapshot(
    payload: dict,
    *,
    game_type: str = "connect_four",
    ttl_seconds: int = DEFAULT_TTL_SECONDS,
) -> str:
    """Create a tamper-evident HMAC-SHA256 v2 token for serverless container continuity.

    Includes schema version (`v`), game type (`game`), issued-at (`iat`), and expiration
    (`exp`). Signing prevents tampering and cross-session reuse, though without a shared
    durable DB it cannot by itself prevent client-side rollback of an earlier token.
    """
    now = int(time.time())
    envelope = {
        **payload,
        "v": SNAPSHOT_VERSION,
        "game": game_type,
        "iat": now,
        "exp": now + max(60, ttl_seconds),
    }
    raw = json.dumps(envelope, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii")
    secret = get_settings().session_secret.encode("utf-8")
    sig = hmac.new(secret, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_game_snapshot(
    token: str | None,
    *,
    expected_game: str | None = None,
    allow_v1: bool = True,
) -> dict | None:
    """Verify HMAC signature, schema version, game type, and expiration strictly."""
    if not token or "." not in token or len(token) > 32_768:
        return None
    b64, sig = token.rsplit(".", 1)
    secret = get_settings().session_secret.encode("utf-8")
    expected = hmac.new(secret, b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        raw = base64.urlsafe_b64decode(b64.encode("ascii"))
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            return None
    except Exception:
        return None

    version = data.get("v")
    if version is None:
        # Backward compatibility for v1 Connect Four snapshots only
        if not allow_v1 or (expected_game is not None and expected_game != "connect_four"):
            return None
        return data

    if version != SNAPSHOT_VERSION:
        return None
    if expected_game is not None and data.get("game") != expected_game:
        return None
    exp = data.get("exp")
    if not isinstance(exp, int | float) or int(time.time()) > int(exp):
        return None
    return data
