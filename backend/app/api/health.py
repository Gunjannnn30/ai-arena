from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    s = get_settings()
    return {
        "status": "ok",
        "service": s.app_name,
        "env": s.app_env,
        "timestamp": datetime.now(UTC).isoformat(),
    }


@router.get("/ready")
def ready(db: Session = Depends(get_db)) -> dict:
    db.execute(text("SELECT 1"))
    s = get_settings()
    return {
        "status": "ready",
        "database": "connected",
        "llm_provider": s.llm_provider if s.llm_enabled else "disabled",
        "timestamp": datetime.now(UTC).isoformat(),
    }
