# Security Policy — AI Arena

## Supported Deployment Model
Public demos run with `LLM_PROVIDER=disabled` so no billable model credentials are exposed or invoked. All core games, search algorithms, and tabular Q-learning run deterministically on local CPU.

## Implemented Safeguards
- Server-side authoritative game validation and optimistic version locking (`expected_version`)
- **Signed Game Snapshots (v2):** HMAC-SHA256 signed envelopes containing schema version (`v=2`), game type, session hash (`sid`), issued-at (`iat`), and expiration (`exp`, 72h). Move history is re-validated legally on rehydration. See [docs/persistence.md](docs/persistence.md) for rollback tradeoffs without a shared database.
- Anonymous HTTP-only session cookies with HMAC-SHA256 hashed tokens and 72-hour expiration
- Double-submit CSRF protection (`X-CSRF-Token`) on cookie-authenticated mutations
- Strict Pydantic v2 input bounds, 256 KB request size cap, per-IP sliding-window rate limits
- Bounded benchmark runner (max 500 matches, max 2 concurrent jobs, cancellation & timeouts)
- Security response headers (`nosniff`, `DENY` framing, strict referrer policy)
- Zero arbitrary code execution; zero secrets committed to Git

## Reporting a Vulnerability
Please open a private security advisory on GitHub at https://github.com/Gunjannnn30/ai-arena/security or contact Gunjan Jain via GitHub profile `@Gunjannnn30`.
