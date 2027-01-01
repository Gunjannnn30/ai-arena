from __future__ import annotations

import heapq
import random
import time
from collections import deque
from dataclasses import dataclass, field

from app.games.gridworld.engine import (
    ACTION_DELTAS,
    ACTIONS,
    Action,
    CellCoord,
    GridWorldEnv,
    GridWorldMap,
)


@dataclass
class GridRunResult:
    agent_id: str
    algorithm: str
    info_access: str
    map_id: str
    success: bool
    steps: int
    path_length: int
    cumulative_reward: float
    path: list[list[int]]
    visited: list[list[int]]
    visited_count: int
    planned_path: list[list[int]]
    decision_time_ms: float
    timed_out: bool = False
    q_values: dict[str, dict[str, float]] = field(default_factory=dict)
    diagnostics: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "agent_id": self.agent_id,
            "algorithm": self.algorithm,
            "info_access": self.info_access,
            "map_id": self.map_id,
            "success": self.success,
            "steps": self.steps,
            "path_length": self.path_length,
            "cumulative_reward": round(self.cumulative_reward, 4),
            "path": self.path,
            "visited": self.visited,
            "visited_count": self.visited_count,
            "planned_path": self.planned_path,
            "decision_time_ms": round(self.decision_time_ms, 3),
            "timed_out": self.timed_out,
            "q_values": self.q_values,
            "diagnostics": self.diagnostics,
        }


def _reconstruct_path(came_from: dict[CellCoord, CellCoord | None], goal: CellCoord) -> list[CellCoord]:
    path: list[CellCoord] = []
    cur: CellCoord | None = goal
    while cur is not None:
        path.append(cur)
        cur = came_from.get(cur)
    path.reverse()
    return path


def _path_to_actions(path: list[CellCoord]) -> list[Action]:
    acts: list[Action] = []
    for i in range(len(path) - 1):
        dr = path[i + 1][0] - path[i][0]
        dc = path[i + 1][1] - path[i][1]
        for a, (adr, adc) in ACTION_DELTAS.items():
            if (dr, dc) == (adr, adc):
                acts.append(a)
                break
    return acts


def run_random_gridworld(
    grid_map: GridWorldMap, *, seed: int = 42, max_steps: int | None = None
) -> GridRunResult:
    t0 = time.perf_counter()
    env = GridWorldEnv(grid_map, max_steps=max_steps)
    rng = random.Random(seed)
    env.reset()
    done = False
    truncated = False
    while not done and not truncated:
        action = rng.choice(ACTIONS)
        res = env.step(action)
        done = res.terminated
        truncated = res.truncated
    dt = (time.perf_counter() - t0) * 1000.0
    unique_visited = list(dict.fromkeys(env.visited))
    return GridRunResult(
        agent_id="gw_random",
        algorithm="seeded_random",
        info_access="interaction_only",
        map_id=grid_map.map_id,
        success=done,
        steps=env.steps,
        path_length=len(env.visited) - 1,
        cumulative_reward=env.cumulative_reward,
        path=[list(c) for c in env.visited],
        visited=[list(c) for c in unique_visited],
        visited_count=len(unique_visited),
        planned_path=[],
        decision_time_ms=dt,
        timed_out=truncated,
        diagnostics={"seed": seed, "max_steps": env.max_steps},
    )


def run_bfs_gridworld(grid_map: GridWorldMap, *, max_steps: int | None = None) -> GridRunResult:
    """Breadth-first search planner using full knowledge of the map (ignores hazard penalties)."""
    t0 = time.perf_counter()
    queue: deque[CellCoord] = deque([grid_map.start])
    came_from: dict[CellCoord, CellCoord | None] = {grid_map.start: None}
    explored_order: list[CellCoord] = []
    found = False

    while queue:
        cur = queue.popleft()
        explored_order.append(cur)
        if cur == grid_map.goal:
            found = True
            break
        for action in ACTIONS:
            dr, dc = ACTION_DELTAS[action]
            nxt = (cur[0] + dr, cur[1] + dc)
            if grid_map.is_walkable(nxt) and nxt not in came_from:
                came_from[nxt] = cur
                queue.append(nxt)

    planned = _reconstruct_path(came_from, grid_map.goal) if found else []
    env = GridWorldEnv(grid_map, max_steps=max_steps)
    env.reset()
    done = False
    truncated = False
    if found:
        for action in _path_to_actions(planned):
            res = env.step(action)
            done = res.terminated
            truncated = res.truncated
            if done or truncated:
                break

    dt = (time.perf_counter() - t0) * 1000.0
    return GridRunResult(
        agent_id="gw_bfs",
        algorithm="breadth_first_search",
        info_access="known_map",
        map_id=grid_map.map_id,
        success=done,
        steps=env.steps,
        path_length=max(0, len(planned) - 1),
        cumulative_reward=env.cumulative_reward,
        path=[list(c) for c in env.visited],
        visited=[list(c) for c in explored_order],
        visited_count=len(explored_order),
        planned_path=[list(c) for c in planned],
        decision_time_ms=dt,
        timed_out=truncated,
        diagnostics={
            "nodes_expanded": len(explored_order),
            "heuristic": "none (uninformed)",
            "hazard_aware": False,
        },
    )


def run_astar_gridworld(
    grid_map: GridWorldMap, *, hazard_aware: bool = True, max_steps: int | None = None
) -> GridRunResult:
    """A* planner with Manhattan heuristic; optionally factors hazard penalties into edge cost."""
    t0 = time.perf_counter()

    def h(cell: CellCoord) -> float:
        return abs(cell[0] - grid_map.goal[0]) + abs(cell[1] - grid_map.goal[1])

    pq: list[tuple[float, int, CellCoord]] = [(h(grid_map.start), 0, grid_map.start)]
    tie = 0
    g_score: dict[CellCoord, float] = {grid_map.start: 0.0}
    came_from: dict[CellCoord, CellCoord | None] = {grid_map.start: None}
    explored_order: list[CellCoord] = []
    closed: set[CellCoord] = set()
    found = False

    while pq:
        _, _, cur = heapq.heappop(pq)
        if cur in closed:
            continue
        closed.add(cur)
        explored_order.append(cur)
        if cur == grid_map.goal:
            found = True
            break
        for action in ACTIONS:
            dr, dc = ACTION_DELTAS[action]
            nxt = (cur[0] + dr, cur[1] + dc)
            if not grid_map.is_walkable(nxt):
                continue
            step_cost = 1.0
            if hazard_aware and nxt in grid_map.hazards:
                step_cost += abs(grid_map.reward_config.hazard_penalty)
            tentative = g_score[cur] + step_cost
            if tentative < g_score.get(nxt, float("inf")):
                came_from[nxt] = cur
                g_score[nxt] = tentative
                tie += 1
                heapq.heappush(pq, (tentative + h(nxt), tie, nxt))

    planned = _reconstruct_path(came_from, grid_map.goal) if found else []
    env = GridWorldEnv(grid_map, max_steps=max_steps)
    env.reset()
    done = False
    truncated = False
    if found:
        for action in _path_to_actions(planned):
            res = env.step(action)
            done = res.terminated
            truncated = res.truncated
            if done or truncated:
                break

    dt = (time.perf_counter() - t0) * 1000.0
    return GridRunResult(
        agent_id="gw_astar",
        algorithm="a_star",
        info_access="known_map",
        map_id=grid_map.map_id,
        success=done,
        steps=env.steps,
        path_length=max(0, len(planned) - 1),
        cumulative_reward=env.cumulative_reward,
        path=[list(c) for c in env.visited],
        visited=[list(c) for c in explored_order],
        visited_count=len(explored_order),
        planned_path=[list(c) for c in planned],
        decision_time_ms=dt,
        timed_out=truncated,
        diagnostics={
            "nodes_expanded": len(explored_order),
            "heuristic": "manhattan",
            "hazard_aware": hazard_aware,
        },
    )


def run_qlearning_policy(
    grid_map: GridWorldMap,
    q_table: dict[str, dict[str, float]],
    *,
    epsilon: float = 0.0,
    seed: int = 42,
    max_steps: int | None = None,
    artifact_meta: dict | None = None,
) -> GridRunResult:
    """Execute a learned tabular Q-table policy without further planning or map peeking."""
    t0 = time.perf_counter()
    env = GridWorldEnv(grid_map, max_steps=max_steps)
    rng = random.Random(seed)
    state = env.reset()
    done = False
    truncated = False
    q_trace: dict[str, dict[str, float]] = {}

    while not done and not truncated:
        key = f"{state[0]},{state[1]}"
        row_q = q_table.get(key, {a: 0.0 for a in ACTIONS})
        q_trace[key] = {a: round(float(row_q.get(a, 0.0)), 4) for a in ACTIONS}

        if epsilon > 0.0 and rng.random() < epsilon:
            action = rng.choice(ACTIONS)
        else:
            best_val = max(row_q.get(a, 0.0) for a in ACTIONS)
            best_acts = [a for a in ACTIONS if row_q.get(a, 0.0) == best_val]
            action = rng.choice(best_acts)

        res = env.step(action)
        state = res.next_state
        done = res.terminated
        truncated = res.truncated

    dt = (time.perf_counter() - t0) * 1000.0
    unique_visited = list(dict.fromkeys(env.visited))
    return GridRunResult(
        agent_id="gw_qlearning",
        algorithm="tabular_q_learning",
        info_access="interaction_only",
        map_id=grid_map.map_id,
        success=done,
        steps=env.steps,
        path_length=len(env.visited) - 1,
        cumulative_reward=env.cumulative_reward,
        path=[list(c) for c in env.visited],
        visited=[list(c) for c in unique_visited],
        visited_count=len(unique_visited),
        planned_path=[],
        decision_time_ms=dt,
        timed_out=truncated,
        q_values={k: {a: round(float(v.get(a, 0.0)), 4) for a in ACTIONS} for k, v in q_table.items()},
        diagnostics={
            "epsilon": epsilon,
            "states_in_table": len(q_table),
            "artifact_version": (artifact_meta or {}).get("version", "runtime"),
            "trained_on_map": (artifact_meta or {}).get("train_map_id"),
            "is_held_out_eval": (artifact_meta or {}).get("train_map_id") != grid_map.map_id,
        },
    )
