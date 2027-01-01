from __future__ import annotations

from fastapi import APIRouter, Query

from app.agents.registry import list_all_agents

router = APIRouter(prefix="/api/v1", tags=["agents"])


@router.get("/agents")
def get_agents(game: str | None = Query(default=None)) -> dict:
    agents = list_all_agents()
    if game:
        agents = [a for a in agents if a.game == game]
    return {"agents": [a.to_dict() for a in agents]}
