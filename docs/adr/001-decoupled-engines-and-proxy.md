# ADR-001: Decoupled Authoritative Engines & Same-Origin Proxy

- **Status:** Accepted
- **Date:** 2027-01-01
- **Context:** We need deterministic, tamper-resistant Connect Four and GridWorld rules independent of Three.js rendering, plus clean session cookie handling between Vercel (frontend) and FastAPI (backend).
- **Decision:** Keep all authoritative rules, search algorithms, and benchmark execution in pure Python modules under `backend/app/`. Route browser requests through Next.js `/api/proxy/[...path]`, forwarding session and CSRF cookies on the same origin.
- **Consequences:** Zero CORS cookie fragility in production, server keys remain private, and graphics can switch freely between 3D and 2D with identical state.
