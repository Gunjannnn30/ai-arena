from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(UTC)


class DemoSession(Base):
    __tablename__ = "demo_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    label: Mapped[str] = mapped_column(String(80), default="Anonymous Lab Session")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class AgentConfig(Base):
    __tablename__ = "agent_configs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    game: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    algorithm: Mapped[str] = mapped_column(String(64), nullable=False)
    version: Mapped[str] = mapped_column(String(32), default="1.0.0", nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    info_access: Mapped[str] = mapped_column(String(32), nullable=False)
    config_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class GameRecord(Base):
    __tablename__ = "games"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    session_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("demo_sessions.id", ondelete="CASCADE"), index=True, nullable=True
    )
    game_type: Mapped[str] = mapped_column(String(32), index=True, default="connect_four", nullable=False)
    mode: Mapped[str] = mapped_column(String(32), default="human_vs_ai", nullable=False)
    player_1_type: Mapped[str] = mapped_column(String(64), default="human", nullable=False)
    player_2_type: Mapped[str] = mapped_column(String(64), default="c4_alphabeta", nullable=False)
    player_1_depth: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    player_2_depth: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    seed: Mapped[int] = mapped_column(Integer, default=42, nullable=False)
    status: Mapped[str] = mapped_column(String(32), index=True, default="in_progress", nullable=False)
    current_player: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    board_json: Mapped[list] = mapped_column(JSON, nullable=False)
    winning_cells_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    move_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, onupdate=_now, nullable=False
    )

    moves: Mapped[list[GameMove]] = relationship(
        back_populates="game", cascade="all, delete-orphan", order_by="GameMove.move_number"
    )


class GameMove(Base):
    __tablename__ = "game_moves"
    __table_args__ = (UniqueConstraint("game_id", "move_number", name="uq_game_move_number"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    game_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("games.id", ondelete="CASCADE"), index=True, nullable=False
    )
    move_number: Mapped[int] = mapped_column(Integer, nullable=False)
    player: Mapped[int] = mapped_column(Integer, nullable=False)
    actor_id: Mapped[str] = mapped_column(String(64), nullable=False)
    row_idx: Mapped[int] = mapped_column(Integer, nullable=False)
    col_idx: Mapped[int] = mapped_column(Integer, nullable=False)
    decision_time_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    nodes_expanded: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    nodes_pruned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    heuristic_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    decision_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)

    game: Mapped[GameRecord] = relationship(back_populates="moves")


class GridWorldMapRecord(Base):
    __tablename__ = "gridworld_maps"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    session_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("demo_sessions.id", ondelete="CASCADE"), index=True, nullable=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    size: Mapped[int] = mapped_column(Integer, nullable=False)
    seed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    split: Mapped[str] = mapped_column(String(16), default="custom", nullable=False)
    layout_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    solvable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class BenchmarkRun(Base):
    __tablename__ = "benchmark_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    session_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("demo_sessions.id", ondelete="CASCADE"), index=True, nullable=True
    )
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    is_seed_baseline: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    game: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    agent_a: Mapped[str] = mapped_column(String(64), nullable=False)
    agent_b: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(24), index=True, default="queued", nullable=False)
    seed: Mapped[int] = mapped_column(Integer, default=42, nullable=False)
    total_matches: Mapped[int] = mapped_column(Integer, nullable=False)
    completed_matches: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    config_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    summary_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    cancel_requested: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    results: Mapped[list[BenchmarkResult]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )


class BenchmarkResult(Base):
    __tablename__ = "benchmark_results"
    __table_args__ = (Index("ix_benchmark_results_run_match", "run_id", "match_index"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    run_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("benchmark_runs.id", ondelete="CASCADE"), index=True, nullable=False
    )
    match_index: Mapped[int] = mapped_column(Integer, nullable=False)
    first_player_agent: Mapped[str] = mapped_column(String(64), nullable=False)
    second_player_agent: Mapped[str | None] = mapped_column(String(64), nullable=True)
    winner_agent: Mapped[str | None] = mapped_column(String(64), nullable=True)
    outcome: Mapped[str] = mapped_column(String(24), nullable=False)  # agent_a_win, agent_b_win, draw, success, fail
    steps: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reward: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_latency_a_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    mean_latency_b_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    nodes_a: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    nodes_pruned_a: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    nodes_b: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    nodes_pruned_b: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    timed_out: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    invalid_move: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    details_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    run: Mapped[BenchmarkRun] = relationship(back_populates="results")


class TrainingRun(Base):
    __tablename__ = "training_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    algorithm: Mapped[str] = mapped_column(String(64), nullable=False)
    version: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    train_map_id: Mapped[str] = mapped_column(String(64), nullable=False)
    seed: Mapped[int] = mapped_column(Integer, nullable=False)
    episodes: Mapped[int] = mapped_column(Integer, nullable=False)
    config_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    summary_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    learning_curve_json: Mapped[list] = mapped_column(JSON, nullable=False)
    heldout_eval_json: Mapped[list] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class ModelArtifact(Base):
    __tablename__ = "model_artifacts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    training_run_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("training_runs.id", ondelete="CASCADE"), nullable=False
    )
    version: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    algorithm: Mapped[str] = mapped_column(String(64), nullable=False)
    file_path: Mapped[str] = mapped_column(String(255), nullable=False)
    sha256_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    payload_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    session_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("demo_sessions.id", ondelete="SET NULL"), index=True, nullable=True
    )
    event_type: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    payload_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
