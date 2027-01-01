from __future__ import annotations

import argparse
import json
from pathlib import Path

from app.agents.gridworld_agents import (
    run_astar_gridworld,
    run_bfs_gridworld,
    run_qlearning_policy,
    run_random_gridworld,
)
from app.games.gridworld.maps import get_canonical_training_map, get_heldout_eval_maps
from app.learning.q_learning import (
    QLearningConfig,
    build_artifact,
    load_artifact,
    save_artifact,
)

DEFAULT_ARTIFACT = Path(__file__).resolve().parents[2] / "artifacts" / "qtable_8x8_v1.json"


def cmd_train(args: argparse.Namespace) -> None:
    cfg = QLearningConfig(
        episodes=args.episodes,
        learning_rate=args.lr,
        discount_factor=args.gamma,
        epsilon_start=args.epsilon_start,
        epsilon_min=args.epsilon_min,
        epsilon_decay=args.epsilon_decay,
        seed=args.seed,
    )
    train_map = get_canonical_training_map()
    eval_maps = get_heldout_eval_maps()
    artifact = build_artifact(train_map, eval_maps, cfg, version=args.version)
    out = Path(args.output)
    save_artifact(artifact, out)
    print(f"Saved Q-learning artifact to {out}")
    print(f"SHA-256: {artifact['sha256_checksum']}")
    print(json.dumps(artifact["summary"], indent=2))


def cmd_evaluate(args: argparse.Namespace) -> None:
    artifact = load_artifact(Path(args.artifact))
    eval_maps = [get_canonical_training_map(), *get_heldout_eval_maps()]
    results = []
    for m in eval_maps:
        res = run_qlearning_policy(
            m, artifact["q_table"], epsilon=0.0, seed=args.seed, artifact_meta=artifact
        )
        results.append(
            {
                "map_id": m.map_id,
                "split": m.split,
                "success": res.success,
                "steps": res.steps,
                "reward": round(res.cumulative_reward, 4),
                "timed_out": res.timed_out,
            }
        )
    print(json.dumps(results, indent=2))


def cmd_compare(args: argparse.Namespace) -> None:
    artifact = load_artifact(Path(args.artifact))
    maps = get_heldout_eval_maps()
    rows = []
    for m in maps:
        q = run_qlearning_policy(m, artifact["q_table"], seed=args.seed, artifact_meta=artifact)
        b = run_bfs_gridworld(m)
        a = run_astar_gridworld(m, hazard_aware=True)
        r = run_random_gridworld(m, seed=args.seed)
        rows.append(
            {
                "map_id": m.map_id,
                "q_learning": {"success": q.success, "steps": q.steps, "reward": round(q.cumulative_reward, 3)},
                "bfs": {"success": b.success, "steps": b.steps, "reward": round(b.cumulative_reward, 3)},
                "astar": {"success": a.success, "steps": a.steps, "reward": round(a.cumulative_reward, 3)},
                "random": {"success": r.success, "steps": r.steps, "reward": round(r.cumulative_reward, 3)},
            }
        )
    print(json.dumps(rows, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="AI Arena reproducible Q-learning CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_train = sub.add_parser("train", help="Train tabular Q-learning on the canonical 8x8 map")
    p_train.add_argument("--episodes", type=int, default=800)
    p_train.add_argument("--lr", type=float, default=0.2)
    p_train.add_argument("--gamma", type=float, default=0.96)
    p_train.add_argument("--epsilon-start", type=float, default=1.0)
    p_train.add_argument("--epsilon-min", type=float, default=0.05)
    p_train.add_argument("--epsilon-decay", type=float, default=0.994)
    p_train.add_argument("--seed", type=int, default=2027)
    p_train.add_argument("--version", type=str, default="qtable-8x8-v1")
    p_train.add_argument("--output", type=str, default=str(DEFAULT_ARTIFACT))
    p_train.set_defaults(func=cmd_train)

    p_eval = sub.add_parser("evaluate", help="Evaluate a saved Q-table artifact")
    p_eval.add_argument("--artifact", type=str, default=str(DEFAULT_ARTIFACT))
    p_eval.add_argument("--seed", type=int, default=2027)
    p_eval.set_defaults(func=cmd_evaluate)

    p_cmp = sub.add_parser("compare", help="Compare Q-learning against BFS, A*, and Random on held-out maps")
    p_cmp.add_argument("--artifact", type=str, default=str(DEFAULT_ARTIFACT))
    p_cmp.add_argument("--seed", type=int, default=2027)
    p_cmp.set_defaults(func=cmd_compare)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
