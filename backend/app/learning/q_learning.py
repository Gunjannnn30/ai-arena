from __future__ import annotations

import hashlib
import json
import random
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from app.agents.gridworld_agents import (
    run_astar_gridworld,
    run_bfs_gridworld,
    run_qlearning_policy,
    run_random_gridworld,
)
from app.games.gridworld.engine import ACTIONS, GridWorldEnv, GridWorldMap


@dataclass
class QLearningConfig:
    episodes: int = 800
    learning_rate: float = 0.2
    discount_factor: float = 0.96
    epsilon_start: float = 1.0
    epsilon_min: float = 0.05
    epsilon_decay: float = 0.994
    seed: int = 2027
    max_steps_per_episode: int = 160

    def to_dict(self) -> dict:
        return {
            "episodes": self.episodes,
            "learning_rate": self.learning_rate,
            "discount_factor": self.discount_factor,
            "epsilon_start": self.epsilon_start,
            "epsilon_min": self.epsilon_min,
            "epsilon_decay": self.epsilon_decay,
            "seed": self.seed,
            "max_steps_per_episode": self.max_steps_per_episode,
        }


def train_tabular_q_learning(
    grid_map: GridWorldMap, config: QLearningConfig
) -> tuple[dict[str, dict[str, float]], list[dict]]:
    """Real model-free tabular Q-learning trained purely via environment interaction."""
    rng = random.Random(config.seed)
    env = GridWorldEnv(grid_map, max_steps=config.max_steps_per_episode)
    q_table: dict[str, dict[str, float]] = {}

    def get_row(r: int, c: int) -> dict[str, float]:
        key = f"{r},{c}"
        if key not in q_table:
            q_table[key] = {a: 0.0 for a in ACTIONS}
        return q_table[key]

    epsilon = config.epsilon_start
    history: list[dict] = []

    for ep in range(1, config.episodes + 1):
        state = env.reset()
        done = False
        truncated = False

        while not done and not truncated:
            row_q = get_row(state[0], state[1])
            if rng.random() < epsilon:
                action = rng.choice(ACTIONS)
            else:
                best_val = max(row_q.values())
                best_actions = [a for a, v in row_q.items() if v == best_val]
                action = rng.choice(best_actions)

            step_res = env.step(action)
            next_row = get_row(step_res.next_state[0], step_res.next_state[1])
            best_next = 0.0 if step_res.terminated else max(next_row.values())
            td_target = step_res.reward + config.discount_factor * best_next
            td_error = td_target - row_q[action]
            row_q[action] += config.learning_rate * td_error

            state = step_res.next_state
            done = step_res.terminated
            truncated = step_res.truncated

        history.append(
            {
                "episode": ep,
                "reward": round(env.cumulative_reward, 4),
                "steps": env.steps,
                "success": done,
                "epsilon": round(epsilon, 4),
            }
        )
        epsilon = max(config.epsilon_min, epsilon * config.epsilon_decay)

    # Round final Q-table cleanly for compact reproducible JSON
    rounded = {
        k: {a: round(v, 5) for a, v in sorted(row.items())}
        for k, row in sorted(q_table.items())
    }
    return rounded, history


def compute_checksum(payload: dict) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def build_artifact(
    train_map: GridWorldMap,
    eval_maps: list[GridWorldMap],
    config: QLearningConfig,
    version: str = "qtable-8x8-v1",
) -> dict:
    q_table, history = train_tabular_q_learning(train_map, config)

    # Compact downsampled learning curve (bucketed every 20 episodes for UI charts)
    bucket_size = max(1, config.episodes // 40)
    curve = []
    for i in range(0, len(history), bucket_size):
        chunk = history[i : i + bucket_size]
        curve.append(
            {
                "episode_end": chunk[-1]["episode"],
                "mean_reward": round(sum(x["reward"] for x in chunk) / len(chunk), 4),
                "success_rate": round(sum(1 for x in chunk if x["success"]) / len(chunk), 4),
                "mean_steps": round(sum(x["steps"] for x in chunk) / len(chunk), 2),
                "epsilon": chunk[-1]["epsilon"],
            }
        )

    meta_stub = {"version": version, "train_map_id": train_map.map_id}
    train_eval = run_qlearning_policy(train_map, q_table, epsilon=0.0, seed=config.seed, artifact_meta=meta_stub)

    heldout_results = []
    for em in eval_maps:
        q_res = run_qlearning_policy(em, q_table, epsilon=0.0, seed=config.seed, artifact_meta=meta_stub)
        bfs_res = run_bfs_gridworld(em)
        astar_res = run_astar_gridworld(em, hazard_aware=True)
        rand_res = run_random_gridworld(em, seed=config.seed)
        heldout_results.append(
            {
                "map_id": em.map_id,
                "map_name": em.name,
                "shortest_path_length": em.shortest_path_length(),
                "q_learning": {
                    "success": q_res.success,
                    "steps": q_res.steps,
                    "reward": round(q_res.cumulative_reward, 4),
                    "timed_out": q_res.timed_out,
                },
                "bfs": {
                    "success": bfs_res.success,
                    "steps": bfs_res.steps,
                    "reward": round(bfs_res.cumulative_reward, 4),
                    "visited_count": bfs_res.visited_count,
                },
                "astar": {
                    "success": astar_res.success,
                    "steps": astar_res.steps,
                    "reward": round(astar_res.cumulative_reward, 4),
                    "visited_count": astar_res.visited_count,
                },
                "random": {
                    "success": rand_res.success,
                    "steps": rand_res.steps,
                    "reward": round(rand_res.cumulative_reward, 4),
                    "timed_out": rand_res.timed_out,
                },
            }
        )

    # First-seen episode where moving success >= 90%
    convergence_episode = None
    for pt in curve:
        if pt["success_rate"] >= 0.9:
            convergence_episode = pt["episode_end"]
            break

    core = {
        "version": version,
        "algorithm": "tabular_q_learning",
        "trained_at": datetime.now(UTC).isoformat(),
        "train_map_id": train_map.map_id,
        "train_map_size": train_map.size,
        "reward_config": train_map.to_dict()["reward_config"],
        "config": config.to_dict(),
        "summary": {
            "train_eval_success": train_eval.success,
            "train_eval_steps": train_eval.steps,
            "train_eval_reward": round(train_eval.cumulative_reward, 4),
            "heldout_success_rate": round(
                sum(1 for r in heldout_results if r["q_learning"]["success"]) / max(1, len(heldout_results)),
                4,
            ),
            "heldout_mean_steps": round(
                sum(r["q_learning"]["steps"] for r in heldout_results) / max(1, len(heldout_results)),
                2,
            ),
            "heldout_mean_reward": round(
                sum(r["q_learning"]["reward"] for r in heldout_results) / max(1, len(heldout_results)),
                4,
            ),
            "convergence_episode_90pct": convergence_episode,
            "states_learned": len(q_table),
        },
        "learning_curve": curve,
        "heldout_evaluation": heldout_results,
        "q_table": q_table,
    }
    core["sha256_checksum"] = compute_checksum({"q_table": q_table, "config": config.to_dict()})
    return core


def save_artifact(artifact: dict, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(artifact, indent=2), encoding="utf-8")


def load_artifact(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))
