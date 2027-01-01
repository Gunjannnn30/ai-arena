from __future__ import annotations

from collections import Counter

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.entities import AuditEvent, BenchmarkRun, GameRecord, TrainingRun
from app.schemas.api_schemas import TrackEventRequest
from app.services.session import get_optional_session, get_or_create_session

router = APIRouter(prefix="/api/v1", tags=["analytics"])


@router.get("/analytics")
def get_analytics(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    sess = get_or_create_session(request, response, db)

    completed_benchmarks = db.scalars(
        select(BenchmarkRun)
        .where(
            BenchmarkRun.status == "completed",
            or_(BenchmarkRun.is_public.is_(True), BenchmarkRun.session_id == sess.id),
        )
        .order_by(BenchmarkRun.created_at.desc())
        .limit(40)
    ).all()

    c4_summaries = []
    gw_summaries = []
    othello_summaries = []
    g2048_summaries = []
    for run in completed_benchmarks:
        if not run.summary_json:
            continue
        if run.game == "connect_four":
            c4_summaries.append(
                {
                    "id": run.id,
                    "name": run.name,
                    "is_seed_baseline": run.is_seed_baseline,
                    "sample_size": run.summary_json.get("sample_size", 0),
                    "agent_a": run.summary_json.get("agent_a", {}),
                    "agent_b": run.summary_json.get("agent_b", {}),
                    "created_at": run.created_at.isoformat() if run.created_at else None,
                }
            )
        elif run.game == "othello":
            othello_summaries.append(
                {
                    "id": run.id,
                    "name": run.name,
                    "is_seed_baseline": run.is_seed_baseline,
                    "sample_size": run.summary_json.get("sample_size", 0),
                    "agent_a": run.summary_json.get("agent_a", {}),
                    "agent_b": run.summary_json.get("agent_b", {}),
                    "created_at": run.created_at.isoformat() if run.created_at else None,
                }
            )
        elif run.game == "2048":
            g2048_summaries.append(
                {
                    "id": run.id,
                    "name": run.name,
                    "is_seed_baseline": run.is_seed_baseline,
                    "sample_size": run.summary_json.get("sample_size", 0),
                    "agent_a": run.summary_json.get("agent_a", {}),
                    "created_at": run.created_at.isoformat() if run.created_at else None,
                }
            )
        else:
            gw_summaries.append(
                {
                    "id": run.id,
                    "name": run.name,
                    "is_seed_baseline": run.is_seed_baseline,
                    "sample_size": run.summary_json.get("sample_size", 0),
                    "agent_a": run.summary_json.get("agent_a", {}),
                    "created_at": run.created_at.isoformat() if run.created_at else None,
                }
            )

    training = db.scalar(select(TrainingRun).order_by(TrainingRun.created_at.desc()))

    # Product analytics (clearly separating synthetic seed events vs real session events)
    real_events = db.scalars(
        select(AuditEvent).where(AuditEvent.is_synthetic.is_(False))
    ).all()
    synth_count = db.scalar(
        select(func.count()).select_from(AuditEvent).where(AuditEvent.is_synthetic.is_(True))
    ) or 0
    total_games = db.scalar(select(func.count()).select_from(GameRecord)) or 0
    completed_games = (
        db.scalar(
            select(func.count())
            .select_from(GameRecord)
            .where(GameRecord.status != "in_progress")
        )
        or 0
    )

    event_counts = Counter(e.event_type for e in real_events)
    agent_picks = Counter(
        str(e.payload_json.get("agent_id"))
        for e in real_events
        if e.event_type == "agent_selected" and e.payload_json.get("agent_id")
    )

    return {
        "algorithm_performance": {
            "connect_four_benchmarks": c4_summaries,
            "gridworld_benchmarks": gw_summaries,
            "othello_benchmarks": othello_summaries,
            "game2048_benchmarks": g2048_summaries,
            "training_curve": training.learning_curve_json if training else [],
            "training_summary": training.summary_json if training else None,
            "heldout_evaluation": training.heldout_eval_json if training else [],
        },
        "product_analytics": {
            "note": "Privacy-conscious session telemetry; zero personal identifiers collected. Synthetic seed events are separated from live events.",
            "synthetic_seed_event_count": int(synth_count),
            "live_event_counts": dict(event_counts),
            "total_games_created": int(total_games),
            "completed_games": int(completed_games),
            "game_completion_rate": round(completed_games / total_games, 4) if total_games else 0.0,
            "benchmark_completion_rate": round(
                len(completed_benchmarks)
                / max(
                    1,
                    db.scalar(
                        select(func.count())
                        .select_from(BenchmarkRun)
                        .where(or_(BenchmarkRun.is_public.is_(True), BenchmarkRun.session_id == sess.id))
                    )
                    or 1,
                ),
                4,
            ),
            "most_selected_agents": [
                {"agent_id": aid, "count": cnt} for aid, cnt in agent_picks.most_common(6)
            ],
        },
    }


@router.post("/analytics/events", status_code=201)
def track_event(
    payload: TrackEventRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    # Use optional session so fire-and-forget telemetry beacons never mint/overwrite
    # a session cookie racing with concurrent game creation requests.
    sess = get_optional_session(request, db)
    ev = AuditEvent(
        session_id=sess.id if sess else None,
        event_type=payload.event_type,
        is_synthetic=False,
        payload_json=payload.payload,
    )
    db.add(ev)
    db.commit()
    return {"recorded": True, "event_type": payload.event_type}
