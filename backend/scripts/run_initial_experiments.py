"""Run reproducible baseline experiments and save JSON/Markdown reports to experiments/reports/."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.agents.connect_four_agents import AlphaBetaConnectFourAgent, MinimaxConnectFourAgent  # noqa: E402
from app.games.connect_four.engine import ConnectFourState  # noqa: E402
from app.learning.q_learning import load_artifact  # noqa: E402


def main() -> None:
    out_dir = ROOT / "experiments" / "reports"
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Exact Minimax vs Alpha-Beta node-count verification on identical opening states
    states = [
        ("empty_board", ConnectFourState()),
        ("mid_opening_3ply", ConnectFourState.from_moves([3, 3, 2, 4, 3])),
        ("tactical_6ply", ConnectFourState.from_moves([3, 2, 3, 4, 2, 3, 4])),
    ]
    ab_vs_mm = []
    for label, st in states:
        for depth in (3, 4):
            mm = MinimaxConnectFourAgent().choose_move(st, depth=depth, time_limit_ms=10000, include_tree=False)
            ab = AlphaBetaConnectFourAgent().choose_move(st, depth=depth, time_limit_ms=10000, include_tree=False)
            reduction = 1.0 - (ab.nodes_expanded / mm.nodes_expanded) if mm.nodes_expanded else 0.0
            ab_vs_mm.append(
                {
                    "position": label,
                    "depth": depth,
                    "minimax_score": mm.heuristic_score,
                    "alphabeta_score": ab.heuristic_score,
                    "scores_match": mm.heuristic_score == ab.heuristic_score,
                    "minimax_nodes": mm.nodes_expanded,
                    "alphabeta_nodes": ab.nodes_expanded,
                    "alphabeta_pruned": ab.nodes_pruned,
                    "node_reduction_pct": round(reduction * 100.0, 2),
                    "minimax_ms": round(mm.decision_time_ms, 2),
                    "alphabeta_ms": round(ab.decision_time_ms, 2),
                }
            )

    (out_dir / "search_pruning_report.json").write_text(json.dumps(ab_vs_mm, indent=2), encoding="utf-8")

    # 2. Copy bundled Q-learning summary (without full Q-table bloat)
    art = load_artifact(ROOT / "backend" / "artifacts" / "qtable_8x8_v1.json")
    q_report = {k: v for k, v in art.items() if k != "q_table"}
    (out_dir / "qlearning_8x8_report.json").write_text(json.dumps(q_report, indent=2), encoding="utf-8")

    print(json.dumps(ab_vs_mm, indent=2))
    print("\nQ-learning summary:")
    print(json.dumps(q_report["summary"], indent=2))


if __name__ == "__main__":
    main()
