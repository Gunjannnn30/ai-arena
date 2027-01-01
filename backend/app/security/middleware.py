from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from app.config import get_settings

MAX_REQUEST_BODY_BYTES = 256 * 1024  # 256 KB
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_MUTATION_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class SecurityMiddleware(BaseHTTPMiddleware):
    """Adds security headers, enforces body size limit, rate limits, and optional CSRF checks."""

    async def dispatch(self, request: Request, call_next) -> Response:
        # 1. Request body size check
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > MAX_REQUEST_BODY_BYTES:
            return JSONResponse(
                status_code=413,
                content={"error": "request_too_large", "message": "Request body exceeds 256 KB limit."},
            )

        # 2. Lightweight in-memory rate limit (skip health checks)
        path = request.url.path
        if not path.startswith(("/health", "/ready")):
            client_ip = request.client.host if request.client else "unknown"
            now = time.monotonic()
            limit = 60 if request.method in _MUTATION_METHODS else 180
            window = 60.0
            key = f"{client_ip}:{request.method in _MUTATION_METHODS}"
            with _RATE_LOCK:
                bucket = _RATE_BUCKETS[key]
                while bucket and now - bucket[0] > window:
                    bucket.popleft()
                if len(bucket) >= limit:
                    return JSONResponse(
                        status_code=429,
                        content={"error": "rate_limited", "message": "Too many requests; please slow down."},
                    )
                bucket.append(now)

        # 3. Double-submit CSRF check for cookie-authenticated mutations
        settings = get_settings()
        if (
            settings.csrf_enabled
            and request.method in _MUTATION_METHODS
            and path.startswith("/api/")
            and request.cookies.get("ai_arena_sid")
            and not request.headers.get("X-Arena-Session")
        ):
            cookie_csrf = request.cookies.get("ai_arena_csrf")
            header_csrf = request.headers.get("X-CSRF-Token")
            if not cookie_csrf or not header_csrf or cookie_csrf != header_csrf:
                return JSONResponse(
                    status_code=403,
                    content={"error": "csrf_invalid", "message": "Missing or invalid CSRF token."},
                )

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        return response
