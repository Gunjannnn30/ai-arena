# Deployment Guide (Zero Docker)

## Architecture
- **Frontend:** Vercel (`frontend/` root directory, Next.js 15 App Router).
- **Backend:** Render native Python runtime (`render.yaml`) **or** Railway native Python/Railpack service.
- **Database:** Managed PostgreSQL (`DATABASE_URL` normalized automatically to `postgresql+psycopg://`).

## Environment Variables
### Backend
- `APP_ENV=production`
- `DATABASE_URL=<managed-postgres-url>`
- `SESSION_SECRET=<long-random-secret>`
- `COOKIE_SECURE=true`
- `CSRF_ENABLED=true`
- `ALLOWED_ORIGINS=https://<your-vercel-domain>`
- `LLM_PROVIDER=disabled`

### Frontend (Vercel)
- `BACKEND_API_URL=https://<your-backend-domain>`
- `NEXT_PUBLIC_APP_NAME=AI Arena`

## Windows PowerShell Local Setup (No Docker)
```powershell
# Backend
cd backend
uv venv .venv --python 3.11
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
Copy-Item .env.example .env
.venv\Scripts\python.exe -m app.learning.cli train --episodes 800 --seed 2027 --output artifacts/qtable_8x8_v1.json
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

## Rollback & Operations
- **Database Migrations:** Run `alembic upgrade head` before starting `uvicorn` in production.
- **Single-Worker Limitation:** Benchmark jobs run in an in-process `ThreadPoolExecutor(max_workers=2)`. Restarts interrupt active queued jobs; completed runs are durable in PostgreSQL.
- **Health Checks:** `/health` (liveness) and `/ready` (database connectivity).
