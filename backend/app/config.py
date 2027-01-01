from __future__ import annotations

import os
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_db_url() -> str:
    if os.environ.get("VERCEL"):
        return "sqlite:////tmp/ai_arena.db"
    return "sqlite:///./ai_arena.db"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    app_name: str = "AI Arena API"
    database_url: str = _default_db_url()
    session_secret: str = "dev-only-change-in-production-ai-arena-secret-key"
    cookie_secure: bool = False
    csrf_enabled: bool = True
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    max_benchmark_matches: int = 500
    max_concurrent_jobs: int = 2
    max_search_depth: int = 6
    request_timeout_seconds: int = 15

    # Optional LLM Agent (disabled by default)
    llm_provider: str = "disabled"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    llm_timeout_seconds: float = 8.0
    llm_max_tokens: int = 150
    llm_allow_fallback: bool = False

    # Retention for anonymous temporary sessions (hours)
    session_retention_hours: int = 72

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def normalized_database_url(self) -> str:
        url = self.database_url
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg://", 1)
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def llm_enabled(self) -> bool:
        if self.llm_provider.lower() == "openai" and self.openai_api_key:
            return True
        return bool(self.llm_provider.lower() == "gemini" and self.gemini_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
