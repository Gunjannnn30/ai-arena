# Security Controls & Threat Model

See root [SECURITY.md](../SECURITY.md) for disclosure policy.

## Key Controls
1. **Input & Bounds Validation:** Pydantic v2 schemas enforce board columns `0–6`, search depth `1–6`, benchmark matches `2–500`, map sizes `{5, 8, 12}`.
2. **No Arbitrary Code Execution:** User input never executes as Python or JavaScript.
3. **Session Isolation:** Anonymous HTTP-only session cookies (`ai_arena_sid`) store only SHA-256 HMAC hashes in `demo_sessions`. Games and private benchmarks verify ownership.
4. **CSRF Protection:** Cookie-authenticated mutations validate double-submit `X-CSRF-Token` against `ai_arena_csrf`.
5. **Rate & Body Limits:** In-memory sliding-window rate limits (60 mutating / 180 read req/min/IP) and 256 KB max request payload.
6. **Concurrency & Compute Caps:** Max 2 concurrent benchmark jobs, per-move search time budgets, and optional LLM disabled by default (`LLM_PROVIDER=disabled`).
7. **Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
8. **Zero Secrets in Client Bundles:** Backend proxy keeps `BACKEND_API_URL` and any optional LLM keys strictly server-side.
