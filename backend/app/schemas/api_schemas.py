from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class CreateGameRequest(BaseModel):
    mode: Literal["human_vs_ai", "ai_vs_ai", "human_vs_human"] = "human_vs_ai"
    player_1_type: str = Field(default="human", max_length=64)
    player_2_type: str = Field(default="c4_alphabeta", max_length=64)
    player_1_depth: int = Field(default=3, ge=1, le=6)
    player_2_depth: int = Field(default=4, ge=1, le=6)
    seed: int = Field(default=42, ge=0, le=9_999_999)


class MoveRequest(BaseModel):
    column: int = Field(..., ge=0, le=6)
    expected_version: int | None = Field(default=None, ge=1)


class AgentStepRequest(BaseModel):
    depth: int | None = Field(default=None, ge=1, le=6)
    time_limit_ms: int = Field(default=2000, ge=100, le=10000)
    expected_version: int | None = Field(default=None, ge=1)
    include_tree: bool = True


# --- Othello ---
class CreateOthelloGameRequest(BaseModel):
    mode: Literal["human_vs_ai", "ai_vs_ai", "human_vs_human"] = "human_vs_ai"
    player_1_type: str = Field(default="human", max_length=64)
    player_2_type: str = Field(default="oth_mcts", max_length=64)
    player_1_depth: int = Field(default=3, ge=1, le=4)
    player_2_depth: int = Field(default=3, ge=1, le=4)
    simulations: int = Field(default=160, ge=20, le=600)
    seed: int = Field(default=42, ge=0, le=9_999_999)


class OthelloMoveRequest(BaseModel):
    row: int = Field(..., ge=0, le=7)
    col: int = Field(..., ge=0, le=7)
    expected_version: int | None = Field(default=None, ge=1)


class OthelloAgentStepRequest(BaseModel):
    depth: int | None = Field(default=None, ge=1, le=4)
    simulations: int | None = Field(default=None, ge=20, le=600)
    time_limit_ms: int = Field(default=2500, ge=100, le=6000)
    expected_version: int | None = Field(default=None, ge=1)
    include_tree: bool = True


# --- 2048 ---
class Create2048GameRequest(BaseModel):
    mode: Literal["human", "ai"] = "human"
    agent_id: str = Field(default="g2048_expectimax", max_length=64)
    depth: int = Field(default=2, ge=1, le=3)
    seed: int = Field(default=42, ge=0, le=9_999_999)
    prob_two: float = Field(default=0.9, ge=0.5, le=1.0)


class Move2048Request(BaseModel):
    direction: Literal["up", "down", "left", "right"]
    expected_version: int | None = Field(default=None, ge=1)


class AgentStep2048Request(BaseModel):
    agent_id: str | None = Field(default=None, max_length=64)
    depth: int | None = Field(default=None, ge=1, le=3)
    time_limit_ms: int = Field(default=1500, ge=100, le=5000)
    expected_version: int | None = Field(default=None, ge=1)
    include_tree: bool = True


# --- GridWorld ---
class GridWorldMapInput(BaseModel):
    name: str = Field(default="Custom Map", min_length=1, max_length=120)
    size: Literal[5, 8, 12] = 8
    start: tuple[int, int] = (0, 0)
    goal: tuple[int, int] = (7, 7)
    obstacles: list[tuple[int, int]] = Field(default_factory=list, max_length=120)
    rewards: list[tuple[int, int]] = Field(default_factory=list, max_length=32)
    hazards: list[tuple[int, int]] = Field(default_factory=list, max_length=32)
    seed: int | None = Field(default=None, ge=0, le=9_999_999)


class GenerateMapRequest(BaseModel):
    size: Literal[5, 8, 12] = 8
    seed: int = Field(default=42, ge=0, le=9_999_999)
    obstacle_density: float = Field(default=0.2, ge=0.0, le=0.45)
    num_rewards: int = Field(default=2, ge=0, le=8)
    num_hazards: int = Field(default=2, ge=0, le=8)
    name: str | None = Field(default=None, max_length=120)


class GridWorldRunRequest(BaseModel):
    map_id: str | None = Field(default=None, max_length=64)
    custom_map: GridWorldMapInput | None = None
    agent_id: Literal["gw_random", "gw_bfs", "gw_astar", "gw_qlearning"] = "gw_astar"
    compare_all: bool = False
    seed: int = Field(default=42, ge=0, le=9_999_999)
    epsilon: float = Field(default=0.0, ge=0.0, le=1.0)
    hazard_aware: bool = True
    max_steps: int | None = Field(default=None, ge=10, le=500)


# --- Benchmarks ---
class CreateBenchmarkRequest(BaseModel):
    name: str = Field(default="Agent Comparison Benchmark", min_length=2, max_length=160)
    game: Literal["connect_four", "gridworld", "othello", "2048"] = "connect_four"
    agent_a: str = Field(..., min_length=2, max_length=64)
    agent_b: str | None = Field(default=None, max_length=64)
    matches: int = Field(default=20, ge=2, le=500)
    seed: int = Field(default=42, ge=0, le=9_999_999)
    depth_a: int = Field(default=3, ge=1, le=6)
    depth_b: int = Field(default=3, ge=1, le=6)
    simulations_a: int = Field(default=80, ge=20, le=400)
    simulations_b: int = Field(default=80, ge=20, le=400)
    time_limit_ms: int = Field(default=1500, ge=100, le=5000)
    grid_map_id: str | None = Field(default=None, max_length=64)
    grid_size: Literal[5, 8, 12] = 8
    is_public: bool = False


class TrackEventRequest(BaseModel):
    event_type: Literal[
        "demo_started",
        "game_completed",
        "agent_selected",
        "benchmark_started",
        "benchmark_completed",
        "replay_opened",
        "graphics_mode_selected",
        "explain_agent_viewed",
    ]
    payload: dict[str, Any] = Field(default_factory=dict)
