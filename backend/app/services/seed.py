from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.registry import list_all_agents
from app.benchmarks.runner import run_benchmark_sync_for_seed
from app.learning.q_learning import load_artifact
from app.models.entities import (
    AgentConfig,
    AuditEvent,
    BenchmarkRun,
    ModelArtifact,
    TrainingRun,
)

DEFAULT_QTABLE_PATH = Path(__file__).resolve().parents[2] / "artifacts" / "qtable_8x8_v1.json"


def seed_initial_data(db: Session, run_baseline_benchmarks: bool = True) -> None:
    """Idempotently seed agent configs, real trained Q-table artifact, and real measured baseline benchmarks."""
    # 1. Agent configurations
    for meta in list_all_agents():
        if not db.get(AgentConfig, meta.agent_id):
            db.add(
                AgentConfig(
                    id=meta.agent_id,
                    name=meta.name,
                    game=meta.game,
                    algorithm=meta.algorithm,
                    version=meta.version,
                    category=meta.category,
                    info_access=meta.info_access,
                    config_json=meta.default_config,
                )
            )
    db.commit()

    # 2. Bundled real Q-learning artifact
    if DEFAULT_QTABLE_PATH.exists():
        data = load_artifact(DEFAULT_QTABLE_PATH)
        version = data["version"]
        existing_run = db.scalar(select(TrainingRun).where(TrainingRun.version == version))
        if not existing_run:
            tr = TrainingRun(
                algorithm=data["algorithm"],
                version=version,
                train_map_id=data["train_map_id"],
                seed=data["config"]["seed"],
                episodes=data["config"]["episodes"],
                config_json=data["config"],
                summary_json=data["summary"],
                learning_curve_json=data["learning_curve"],
                heldout_eval_json=data["heldout_evaluation"],
            )
            db.add(tr)
            db.flush()
            db.add(
                ModelArtifact(
                    training_run_id=tr.id,
                    version=version,
                    algorithm=data["algorithm"],
                    file_path="backend/artifacts/qtable_8x8_v1.json",
                    sha256_checksum=data["sha256_checksum"],
                    payload_json=data,
                )
            )
            db.commit()

    # 3. Synthetic product event placeholder note (clearly labeled is_synthetic=True)
    existing_synth = db.scalar(select(AuditEvent).where(AuditEvent.is_synthetic.is_(True)))
    if not existing_synth:
        db.add(
            AuditEvent(
                session_id=None,
                event_type="demo_started",
                is_synthetic=True,
                payload_json={"note": "Seed marker to distinguish real visitor activity from initialization."},
            )
        )
        db.commit()

    if not run_baseline_benchmarks:
        return

    # 4. Real executed baseline benchmarks (idempotent by name + is_seed_baseline)
    baseline_specs = [
        {
            "name": "Baseline: Alpha-Beta (d=3) vs Minimax (d=3)",
            "game": "connect_four",
            "agent_a": "c4_alphabeta",
            "agent_b": "c4_minimax",
            "total_matches": 12,
            "seed": 1001,
            "config_json": {"depth_a": 3, "depth_b": 3, "time_limit_ms": 2000, "alternated_positions": True},
        },
        {
            "name": "Baseline: Alpha-Beta (d=3) vs Heuristic",
            "game": "connect_four",
            "agent_a": "c4_alphabeta",
            "agent_b": "c4_heuristic",
            "total_matches": 20,
            "seed": 2002,
            "config_json": {"depth_a": 3, "depth_b": 1, "time_limit_ms": 1500, "alternated_positions": True},
        },
        {
            "name": "Baseline: Heuristic vs Seeded Random",
            "game": "connect_four",
            "agent_a": "c4_heuristic",
            "agent_b": "c4_random",
            "total_matches": 30,
            "seed": 3003,
            "config_json": {"depth_a": 1, "depth_b": 0, "time_limit_ms": 1000, "alternated_positions": True},
        },
        {
            "name": "Baseline: A* Search (8×8 Seeded Maps)",
            "game": "gridworld",
            "agent_a": "gw_astar",
            "agent_b": None,
            "total_matches": 40,
            "seed": 4004,
            "config_json": {"grid_size": 8, "grid_map_id": None},
        },
        {
            "name": "Baseline: BFS Planner (8×8 Seeded Maps)",
            "game": "gridworld",
            "agent_a": "gw_bfs",
            "agent_b": None,
            "total_matches": 40,
            "seed": 4004,
            "config_json": {"grid_size": 8, "grid_map_id": None},
        },
        {
            "name": "Baseline: Q-Learning (Held-out 8×8 Seeded Maps)",
            "game": "gridworld",
            "agent_a": "gw_qlearning",
            "agent_b": None,
            "total_matches": 40,
            "seed": 4004,
            "config_json": {"grid_size": 8, "grid_map_id": None},
        },
        {
            "name": "Baseline: Othello Heuristic vs Greedy",
            "game": "othello",
            "agent_a": "oth_heuristic",
            "agent_b": "oth_greedy",
            "total_matches": 8,
            "seed": 5005,
            "config_json": {"depth_a": 1, "depth_b": 1, "simulations_a": 40, "simulations_b": 40, "time_limit_ms": 1200, "alternated_positions": True},
        },
        {
            "name": "Baseline: Othello MCTS (60 sims) vs Random",
            "game": "othello",
            "agent_a": "oth_mcts",
            "agent_b": "oth_random",
            "total_matches": 6,
            "seed": 6006,
            "config_json": {"depth_a": 1, "depth_b": 0, "simulations_a": 60, "simulations_b": 40, "time_limit_ms": 1500, "alternated_positions": True},
        },
        {
            "name": "Baseline: 2048 Heuristic (8 Episodes)",
            "game": "2048",
            "agent_a": "g2048_heuristic",
            "agent_b": None,
            "total_matches": 8,
            "seed": 7007,
            "config_json": {"depth_a": 1, "time_limit_ms": 400},
        },
        {
            "name": "Baseline: 2048 Random Baseline (8 Episodes)",
            "game": "2048",
            "agent_a": "g2048_random",
            "agent_b": None,
            "total_matches": 8,
            "seed": 7007,
            "config_json": {"depth_a": 0, "time_limit_ms": 400},
        },
    ]

    for spec in baseline_specs:
        exists = db.scalar(
            select(BenchmarkRun).where(
                BenchmarkRun.name == spec["name"], BenchmarkRun.is_seed_baseline.is_(True)
            )
        )
        if exists:
            continue
        run = BenchmarkRun(
            session_id=None,
            is_public=True,
            is_seed_baseline=True,
            name=spec["name"],
            game=spec["game"],
            agent_a=spec["agent_a"],
            agent_b=spec["agent_b"],
            status="queued",
            seed=spec["seed"],
            total_matches=spec["total_matches"],
            completed_matches=0,
            config_json=spec["config_json"],
            created_at=datetime.now(UTC),
        )
        db.add(run)
        db.commit()
        db.refresh(run)
        run_benchmark_sync_for_seed(run.id)
