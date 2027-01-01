from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.agents.registry import list_all_agents
from app.benchmarks.reports import (
    export_benchmark_csv,
    export_benchmark_json,
    export_benchmark_markdown,
)
from app.benchmarks.runner import submit_benchmark_job
from app.config import get_settings
from app.database import get_db
from app.models.entities import AuditEvent, BenchmarkResult, BenchmarkRun
from app.schemas.api_schemas import CreateBenchmarkRequest
from app.services.session import get_or_create_session

router = APIRouter(prefix="/api/v1/benchmarks", tags=["benchmarks"])


def _serialize_run(run: BenchmarkRun, include_results: bool = False, db: Session | None = None) -> dict:
    data = {
        "id": run.id,
        "name": run.name,
        "game": run.game,
        "agent_a": run.agent_a,
        "agent_b": run.agent_b,
        "status": run.status,
        "seed": run.seed,
        "total_matches": run.total_matches,
        "completed_matches": run.completed_matches,
        "progress": round(run.completed_matches / max(1, run.total_matches), 4),
        "is_public": run.is_public,
        "is_seed_baseline": run.is_seed_baseline,
        "config": run.config_json,
        "summary": run.summary_json,
        "error_message": run.error_message,
        "cancel_requested": run.cancel_requested,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "started_at": run.started_at.isoformat() if run.started_at else None,
        "completed_at": run.completed_at.isoformat() if run.completed_at else None,
    }
    if include_results and db is not None:
        rows = db.scalars(
            select(BenchmarkResult)
            .where(BenchmarkResult.run_id == run.id)
            .order_by(BenchmarkResult.match_index)
            .limit(250)
        ).all()
        data["results"] = [
            {
                "match_index": r.match_index,
                "first_player_agent": r.first_player_agent,
                "second_player_agent": r.second_player_agent,
                "winner_agent": r.winner_agent,
                "outcome": r.outcome,
                "steps": r.steps,
                "reward": r.reward,
                "mean_latency_a_ms": r.mean_latency_a_ms,
                "mean_latency_b_ms": r.mean_latency_b_ms,
                "nodes_a": r.nodes_a,
                "nodes_pruned_a": r.nodes_pruned_a,
                "nodes_b": r.nodes_b,
                "nodes_pruned_b": r.nodes_pruned_b,
                "timed_out": r.timed_out,
                "invalid_move": r.invalid_move,
            }
            for r in rows
        ]
    return data


def _get_accessible_run(run_id: str, session_id: str, db: Session) -> BenchmarkRun:
    run = db.get(BenchmarkRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Benchmark run not found.")
    if not run.is_public and run.session_id != session_id:
        raise HTTPException(status_code=404, detail="Benchmark run not found in current session.")
    return run


@router.get("")
def list_benchmarks(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    sess = get_or_create_session(request, response, db)
    rows = db.scalars(
        select(BenchmarkRun)
        .where(or_(BenchmarkRun.is_public.is_(True), BenchmarkRun.session_id == sess.id))
        .order_by(BenchmarkRun.created_at.desc())
        .limit(50)
    ).all()
    return {"benchmarks": [_serialize_run(r) for r in rows]}


@router.post("", status_code=202)
def create_benchmark(
    payload: CreateBenchmarkRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    settings = get_settings()
    if payload.matches > settings.max_benchmark_matches:
        raise HTTPException(
            status_code=400,
            detail=f"Max matches per benchmark is {settings.max_benchmark_matches}.",
        )

    is_head_to_head = payload.game in ("connect_four", "othello")
    valid_agents = {a.agent_id: a for a in list_all_agents() if a.game == payload.game}
    if payload.agent_a not in valid_agents:
        raise HTTPException(status_code=400, detail=f"Invalid agent_a '{payload.agent_a}' for {payload.game}.")
    if is_head_to_head:
        if not payload.agent_b or payload.agent_b not in valid_agents:
            raise HTTPException(status_code=400, detail=f"{payload.game} benchmarks require a valid agent_b.")
        if not valid_agents[payload.agent_a].available or not valid_agents[payload.agent_b].available:
            raise HTTPException(
                status_code=400,
                detail="One of the selected agents requires an API key that is not configured.",
            )

    import os
    effective_matches = payload.matches
    if os.environ.get("VERCEL") and payload.game in ("othello", "2048") and effective_matches > 24:
        raise HTTPException(
            status_code=400,
            detail="On serverless deployments, Othello and 2048 inline batches are capped at 24 matches/episodes per request.",
        )

    run = BenchmarkRun(
        session_id=sess.id,
        is_public=payload.is_public,
        is_seed_baseline=False,
        name=payload.name,
        game=payload.game,
        agent_a=payload.agent_a,
        agent_b=payload.agent_b if is_head_to_head else None,
        status="queued",
        seed=payload.seed,
        total_matches=effective_matches,
        completed_matches=0,
        config_json={
            "depth_a": payload.depth_a,
            "depth_b": payload.depth_b,
            "simulations_a": payload.simulations_a,
            "simulations_b": payload.simulations_b,
            "time_limit_ms": payload.time_limit_ms,
            "grid_map_id": payload.grid_map_id,
            "grid_size": payload.grid_size,
            "alternated_positions": is_head_to_head,
        },
    )
    db.add(run)
    db.add(
        AuditEvent(
            session_id=sess.id,
            event_type="benchmark_started",
            payload_json={"game": payload.game, "agent_a": payload.agent_a, "matches": payload.matches},
        )
    )
    db.commit()
    db.refresh(run)

    try:
        submit_benchmark_job(run.id)
    except RuntimeError as exc:
        run.status = "failed"
        run.error_message = str(exc)
        db.commit()
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    db.refresh(run)
    return _serialize_run(run)


@router.get("/{run_id}")
def get_benchmark(
    run_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    run = _get_accessible_run(run_id, sess.id, db)
    return _serialize_run(run, include_results=True, db=db)


@router.post("/{run_id}/cancel")
def cancel_benchmark(
    run_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    run = db.get(BenchmarkRun, run_id)
    if not run or run.session_id != sess.id:
        raise HTTPException(status_code=404, detail="Benchmark run not owned by current session.")
    if run.status in ("completed", "failed", "cancelled"):
        return _serialize_run(run)
    run.cancel_requested = True
    db.commit()
    db.refresh(run)
    return _serialize_run(run)


@router.get("/{run_id}/export")
def export_benchmark(
    run_id: str,
    format: str = Query(default="json", pattern="^(json|csv|md|markdown)$"),
    request: Request = None,  # type: ignore[assignment]
    response: Response = None,  # type: ignore[assignment]
    db: Session = Depends(get_db),
):
    sess = get_or_create_session(request, response, db)
    run = _get_accessible_run(run_id, sess.id, db)
    results = db.scalars(
        select(BenchmarkResult)
        .where(BenchmarkResult.run_id == run.id)
        .order_by(BenchmarkResult.match_index)
    ).all()

    if format == "csv":
        return PlainTextResponse(
            content=export_benchmark_csv(results),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="ai-arena-{run.id[:8]}.csv"'},
        )
    if format in ("md", "markdown"):
        return PlainTextResponse(
            content=export_benchmark_markdown(run),
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="ai-arena-{run.id[:8]}.md"'},
        )
    return PlainTextResponse(
        content=export_benchmark_json(run, results),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="ai-arena-{run.id[:8]}.json"'},
    )
