from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed import seed_initial_data  # noqa: E402

# Ensure schema & real baseline data exist on cold start (serverless lifespan guard)
Base.metadata.create_all(bind=engine)
with SessionLocal() as _db:
    seed_initial_data(_db, run_baseline_benchmarks=True)

__all__ = ["app"]
