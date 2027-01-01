# Contributing to AI Arena

Thanks for your interest in AI Arena!

## Workflow
1. Fork or branch from `main` (never force-push to `main`).
2. Follow the Windows/macOS/Linux native setup in [docs/deployment.md](docs/deployment.md) — no Docker required.
3. Backend checks:
   ```bash
   cd backend && ruff check app tests && pytest -v
   ```
4. Frontend checks:
   ```bash
   cd frontend && npm run typecheck && npm run lint && npm test && npm run build
   ```
5. Keep game engines decoupled from graphics and API layers, and never hardcode benchmark numbers.
