from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from typing import Literal

Action = Literal["up", "down", "left", "right"]
ACTIONS: tuple[Action, ...] = ("up", "down", "left", "right")
ACTION_DELTAS: dict[Action, tuple[int, int]] = {
    "up": (-1, 0),
    "down": (1, 0),
    "left": (0, -1),
    "right": (0, 1),
}
ACTION_TO_INT: dict[Action, int] = {a: i for i, a in enumerate(ACTIONS)}
INT_TO_ACTION: dict[int, Action] = dict(enumerate(ACTIONS))

CellCoord = tuple[int, int]


@dataclass(frozen=True)
class RewardConfig:
    step_penalty: float = -0.04
    wall_penalty: float = -0.15
    goal_reward: float = 10.0
    bonus_reward: float = 2.0
    hazard_penalty: float = -5.0


@dataclass
class GridWorldMap:
    """Immutable-ish grid layout specification."""

    map_id: str
    name: str
    size: int  # 5, 8, or 12
    start: CellCoord
    goal: CellCoord
    obstacles: set[CellCoord] = field(default_factory=set)
    rewards: set[CellCoord] = field(default_factory=set)
    hazards: set[CellCoord] = field(default_factory=set)
    seed: int | None = None
    split: Literal["custom", "train", "eval"] = "custom"
    reward_config: RewardConfig = field(default_factory=RewardConfig)

    def in_bounds(self, coord: CellCoord) -> bool:
        r, c = coord
        return 0 <= r < self.size and 0 <= c < self.size

    def is_walkable(self, coord: CellCoord) -> bool:
        return self.in_bounds(coord) and coord not in self.obstacles

    def validate(self) -> list[str]:
        errors: list[str] = []
        if self.size not in (5, 8, 12):
            errors.append(f"Grid size must be 5, 8, or 12 (got {self.size}).")
        if not self.in_bounds(self.start):
            errors.append("Start cell is out of bounds.")
        if not self.in_bounds(self.goal):
            errors.append("Goal cell is out of bounds.")
        if self.start == self.goal:
            errors.append("Start and goal must be different cells.")
        if self.start in self.obstacles:
            errors.append("Start cell cannot be an obstacle.")
        if self.goal in self.obstacles:
            errors.append("Goal cell cannot be an obstacle.")
        for cell in self.obstacles:
            if not self.in_bounds(cell):
                errors.append(f"Obstacle {cell} is out of bounds.")
        for cell in self.rewards:
            if not self.in_bounds(cell) or cell in self.obstacles or cell in (self.start, self.goal):
                errors.append(f"Reward cell {cell} conflicts with layout rules.")
        for cell in self.hazards:
            if not self.in_bounds(cell) or cell in self.obstacles or cell in (self.start, self.goal):
                errors.append(f"Hazard cell {cell} conflicts with layout rules.")
        return errors

    def shortest_path_length(self) -> int | None:
        """BFS shortest path length from start to goal, ignoring hazards; None if unsolvable."""
        q: deque[tuple[CellCoord, int]] = deque([(self.start, 0)])
        seen: set[CellCoord] = {self.start}
        while q:
            cur, dist = q.popleft()
            if cur == self.goal:
                return dist
            for dr, dc in ACTION_DELTAS.values():
                nxt = (cur[0] + dr, cur[1] + dc)
                if self.is_walkable(nxt) and nxt not in seen:
                    seen.add(nxt)
                    q.append((nxt, dist + 1))
        return None

    def is_solvable(self) -> bool:
        return self.shortest_path_length() is not None

    def to_dict(self) -> dict:
        return {
            "map_id": self.map_id,
            "name": self.name,
            "size": self.size,
            "start": list(self.start),
            "goal": list(self.goal),
            "obstacles": [list(c) for c in sorted(self.obstacles)],
            "rewards": [list(c) for c in sorted(self.rewards)],
            "hazards": [list(c) for c in sorted(self.hazards)],
            "seed": self.seed,
            "split": self.split,
            "solvable": self.is_solvable(),
            "shortest_path_length": self.shortest_path_length(),
            "reward_config": {
                "step_penalty": self.reward_config.step_penalty,
                "wall_penalty": self.reward_config.wall_penalty,
                "goal_reward": self.reward_config.goal_reward,
                "bonus_reward": self.reward_config.bonus_reward,
                "hazard_penalty": self.reward_config.hazard_penalty,
            },
        }


@dataclass
class StepResult:
    next_state: CellCoord
    reward: float
    terminated: bool
    truncated: bool
    hit_wall: bool
    collected_bonus: bool
    hit_hazard: bool


class GridWorldEnv:
    """Gymnasium-compatible GridWorld environment (no hard dependency on gymnasium)."""

    def __init__(self, grid_map: GridWorldMap, max_steps: int | None = None) -> None:
        errors = grid_map.validate()
        if errors:
            raise ValueError("Invalid GridWorld map: " + "; ".join(errors))
        self.grid_map = grid_map
        self.max_steps = max_steps if max_steps is not None else grid_map.size * grid_map.size * 3
        self.agent_pos: CellCoord = grid_map.start
        self.steps: int = 0
        self.collected_rewards: set[CellCoord] = set()
        self.visited: list[CellCoord] = [grid_map.start]
        self.cumulative_reward: float = 0.0

    def state_index(self, coord: CellCoord | None = None) -> int:
        r, c = coord if coord is not None else self.agent_pos
        return r * self.grid_map.size + c

    def reset(self) -> CellCoord:
        self.agent_pos = self.grid_map.start
        self.steps = 0
        self.collected_rewards = set()
        self.visited = [self.grid_map.start]
        self.cumulative_reward = 0.0
        return self.agent_pos

    def step(self, action: Action) -> StepResult:
        if action not in ACTION_DELTAS:
            raise ValueError(f"Unknown action: {action!r}")

        dr, dc = ACTION_DELTAS[action]
        candidate = (self.agent_pos[0] + dr, self.agent_pos[1] + dc)
        rc = self.grid_map.reward_config

        self.steps += 1
        hit_wall = False
        collected_bonus = False
        hit_hazard = False

        if not self.grid_map.is_walkable(candidate):
            next_pos = self.agent_pos
            hit_wall = True
            reward = rc.wall_penalty
        else:
            next_pos = candidate
            reward = rc.step_penalty
            if next_pos in self.grid_map.rewards and next_pos not in self.collected_rewards:
                self.collected_rewards.add(next_pos)
                reward += rc.bonus_reward
                collected_bonus = True
            if next_pos in self.grid_map.hazards:
                reward += rc.hazard_penalty
                hit_hazard = True

        self.agent_pos = next_pos
        self.visited.append(next_pos)

        terminated = next_pos == self.grid_map.goal
        if terminated:
            reward += rc.goal_reward

        truncated = not terminated and self.steps >= self.max_steps
        self.cumulative_reward += reward

        return StepResult(
            next_state=next_pos,
            reward=reward,
            terminated=terminated,
            truncated=truncated,
            hit_wall=hit_wall,
            collected_bonus=collected_bonus,
            hit_hazard=hit_hazard,
        )
