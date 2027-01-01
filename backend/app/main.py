from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import agents, analytics, benchmarks, game2048, games, gridworld, health, othello
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.security.middleware import SecurityMiddleware
from app.services.seed import seed_initial_data
from app.services.session import cleanup_expired_sessions

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("ai_arena")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure schema exists for local SQLite quickstarts; production runs `alembic upgrade head`.
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        removed = cleanup_expired_sessions(db)
        if removed:
            logger.info("Cleaned up %d expired demo sessions", removed)
        seed_initial_data(db, run_baseline_benchmarks=True)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="AI Arena API",
        description="Game Intelligence & Agent Benchmarking Platform — Connect Four, GridWorld, Search & Tabular Q-Learning.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token", "X-Arena-Session", "X-Game-Token"],
    )
    app.add_middleware(SecurityMiddleware)

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception: %s", type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={"error": "internal_server_error", "message": "An unexpected server error occurred."},
        )

    app.include_router(health.router)
    app.include_router(agents.router)
    app.include_router(games.router)
    app.include_router(othello.router)
    app.include_router(game2048.router)
    app.include_router(gridworld.router)
    app.include_router(benchmarks.router)
    app.include_router(analytics.router)
    return app


app = create_app()
