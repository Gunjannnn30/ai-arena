from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.gridworld_agents import (
    run_astar_gridworld,
    run_bfs_gridworld,
    run_qlearning_policy,
    run_random_gridworld,
)
from app.database import get_db
from app.games.gridworld.engine import GridWorldMap
from app.games.gridworld.maps import generate_seeded_map, get_preset_maps
from app.learning.q_learning import load_artifact
from app.models.entities import GridWorldMapRecord, ModelArtifact, TrainingRun
from app.schemas.api_schemas import GenerateMapRequest, GridWorldRunRequest
from app.services.session import get_or_create_session

router = APIRouter(prefix="/api/v1/gridworld", tags=["gridworld"])
DEFAULT_QTABLE_PATH = Path(__file__).resolve().parents[2] / "artifacts" / "qtable_8x8_v1.json"


def _get_qtable_and_meta(db: Session) -> tuple[dict, dict]:
    art = db.scalar(select(ModelArtifact).order_by(ModelArtifact.created_at.desc()))
    if art and art.payload_json:
        return art.payload_json.get("q_table", {}), art.payload_json
    if DEFAULT_QTABLE_PATH.exists():
        data = load_artifact(DEFAULT_QTABLE_PATH)
        return data.get("q_table", {}), data
    return {}, {}


@router.get("/maps")
def list_maps(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    sess = get_or_create_session(request, response, db)
    presets = [m.to_dict() for m in get_preset_maps()]
    custom_rows = db.scalars(
        select(GridWorldMapRecord)
        .where(GridWorldMapRecord.session_id == sess.id)
        .order_by(GridWorldMapRecord.created_at.desc())
        .limit(20)
    ).all()
    custom = [r.layout_json for r in custom_rows]
    return {"presets": presets, "custom": custom}


@router.post("/maps", status_code=201)
def create_or_generate_map(
    payload: GenerateMapRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    gmap = generate_seeded_map(
        size=payload.size,
        seed=payload.seed,
        obstacle_density=payload.obstacle_density,
        num_rewards=payload.num_rewards,
        num_hazards=payload.num_hazards,
        name=payload.name,
        map_id=f"gen-{payload.size}x{payload.size}-s{payload.seed}-{sess.id[:6]}",
        split="custom",
    )
    layout = gmap.to_dict()
    existing = db.get(GridWorldMapRecord, gmap.map_id)
    if existing:
        existing.layout_json = layout
        existing.solvable = gmap.is_solvable()
    else:
        db.add(
            GridWorldMapRecord(
                id=gmap.map_id,
                session_id=sess.id,
                name=gmap.name,
                size=gmap.size,
                seed=gmap.seed,
                split="custom",
                layout_json=layout,
                solvable=gmap.is_solvable(),
            )
        )
    db.commit()
    return layout


@router.post("/run")
def run_gridworld_agent(
    payload: GridWorldRunRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    gmap: GridWorldMap | None = None

    if payload.custom_map is not None:
        cm = payload.custom_map
        gmap = GridWorldMap(
            map_id="custom-inline",
            name=cm.name,
            size=cm.size,
            start=cm.start,
            goal=cm.goal,
            obstacles=set(cm.obstacles),
            rewards=set(cm.rewards),
            hazards=set(cm.hazards),
            seed=cm.seed,
            split="custom",
        )
        errors = gmap.validate()
        if errors:
            raise HTTPException(status_code=400, detail="; ".join(errors))
    elif payload.map_id:
        for preset in get_preset_maps():
            if preset.map_id == payload.map_id:
                gmap = preset
                break
        if gmap is None:
            rec = db.get(GridWorldMapRecord, payload.map_id)
            if rec and rec.session_id == sess.id:
                lj = rec.layout_json
                gmap = GridWorldMap(
                    map_id=lj["map_id"],
                    name=lj["name"],
                    size=lj["size"],
                    start=tuple(lj["start"]),
                    goal=tuple(lj["goal"]),
                    obstacles={tuple(c) for c in lj.get("obstacles", [])},
                    rewards={tuple(c) for c in lj.get("rewards", [])},
                    hazards={tuple(c) for c in lj.get("hazards", [])},
                    seed=lj.get("seed"),
                    split="custom",
                )
    if gmap is None:
        gmap = get_preset_maps()[0]

    q_table, art_meta = _get_qtable_and_meta(db)

    def _run_one(aid: str) -> dict:
        if aid == "gw_random":
            return run_random_gridworld(gmap, seed=payload.seed, max_steps=payload.max_steps).to_dict()
        if aid == "gw_bfs":
            return run_bfs_gridworld(gmap, max_steps=payload.max_steps).to_dict()
        if aid == "gw_astar":
            return run_astar_gridworld(
                gmap, hazard_aware=payload.hazard_aware, max_steps=payload.max_steps
            ).to_dict()
        if aid == "gw_qlearning":
            return run_qlearning_policy(
                gmap,
                q_table,
                epsilon=payload.epsilon,
                seed=payload.seed,
                max_steps=payload.max_steps,
                artifact_meta=art_meta,
            ).to_dict()
        raise HTTPException(status_code=400, detail=f"Unknown GridWorld agent: '{aid}'")

    if payload.compare_all:
        runs = {
            aid: _run_one(aid)
            for aid in ("gw_random", "gw_bfs", "gw_astar", "gw_qlearning")
        }
        return {"map": gmap.to_dict(), "comparison": runs, "result": runs[payload.agent_id]}

    return {"map": gmap.to_dict(), "result": _run_one(payload.agent_id)}


@router.get("/training")
def get_training_summary(db: Session = Depends(get_db)) -> dict:
    run = db.scalar(select(TrainingRun).order_by(TrainingRun.created_at.desc()))
    if run:
        art = db.scalar(select(ModelArtifact).where(ModelArtifact.training_run_id == run.id))
        return {
            "version": run.version,
            "algorithm": run.algorithm,
            "train_map_id": run.train_map_id,
            "seed": run.seed,
            "episodes": run.episodes,
            "config": run.config_json,
            "summary": run.summary_json,
            "learning_curve": run.learning_curve_json,
            "heldout_evaluation": run.heldout_eval_json,
            "sha256_checksum": art.sha256_checksum if art else None,
            "created_at": run.created_at.isoformat() if run.created_at else None,
        }
    if DEFAULT_QTABLE_PATH.exists():
        data = load_artifact(DEFAULT_QTABLE_PATH)
        return {
            "version": data["version"],
            "algorithm": data["algorithm"],
            "train_map_id": data["train_map_id"],
            "seed": data["config"]["seed"],
            "episodes": data["config"]["episodes"],
            "config": data["config"],
            "summary": data["summary"],
            "learning_curve": data["learning_curve"],
            "heldout_evaluation": data["heldout_evaluation"],
            "sha256_checksum": data.get("sha256_checksum"),
            "created_at": data.get("trained_at"),
        }
    raise HTTPException(status_code=404, detail="No Q-learning training artifact found.")
