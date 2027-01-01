"""Run reproducible AI Arena v2 benchmarks for Othello and 2048 and save reports."""
from __future__ import annotations

import json
import statistics
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.agents.mcts.othello_agents import parse_move_key  # noqa: E402
from app.agents.registry import get_2048_agent, get_othello_agent  # noqa: E402
from app.benchmarks.runner import wilson_ci_95  # noqa: E402
from app.games.game2048.engine import Direction, Game2048State, max_tile  # noqa: E402
from app.games.othello.engine import OthelloState  # noqa: E402


def run_othello_pair(agent_a_id: str, agent_b_id: str, matches: int, seed: int, sims: int = 80, depth: int = 2) -> dict:
    a = get_othello_agent(agent_a_id)
    b = get_othello_agent(agent_b_id)
    wins_a = wins_b = draws = 0
    lat_a: list[float] = []
    lat_b: list[float] = []

    for i in range(matches):
        a_first = (i % 2 == 0)
        p1, p2 = (a, b) if a_first else (b, a)
        st = OthelloState()
        while not st.is_terminal:
            cur = p1 if st.current_player == 1 else p2
            is_a = (st.current_player == 1 and a_first) or (st.current_player == 2 and not a_first)
            dec = cur.choose_move(st, seed=seed + i * 101 + st.move_count, depth=depth, simulations=sims, time_limit_ms=1500, include_tree=False)
            r, c = parse_move_key(str(dec.selected_action))
            st.apply_move(r, c, actor_id=cur.agent_id)
            if is_a:
                lat_a.append(dec.decision_time_ms)
            else:
                lat_b.append(dec.decision_time_ms)

        if st.status == "draw":
            draws += 1
        elif (st.status == "player_1_win" and a_first) or (st.status == "player_2_win" and not a_first):
            wins_a += 1
        else:
            wins_b += 1

    return {
        "matchup": f"{agent_a_id} vs {agent_b_id}",
        "matches": matches,
        "seed": seed,
        "alternated_positions": True,
        "wins_a": wins_a,
        "wins_b": wins_b,
        "draws": draws,
        "win_rate_a": round(wins_a / matches, 4),
        "win_rate_a_ci_95": list(wilson_ci_95(wins_a, matches)),
        "mean_latency_a_ms": round(statistics.mean(lat_a), 2) if lat_a else 0.0,
        "mean_latency_b_ms": round(statistics.mean(lat_b), 2) if lat_b else 0.0,
    }


def run_2048_eval(agent_id: str, episodes: int, seed: int, depth: int = 2) -> dict:
    agent = get_2048_agent(agent_id)
    scores: list[int] = []
    tiles: list[int] = []
    lats: list[float] = []
    chance_total = 0

    for i in range(episodes):
        st = Game2048State.new_game(seed=seed + i * 53)
        while st.status == "in_progress" and st.move_count < 600:
            dec = agent.choose_move(st, seed=seed + i * 53 + st.move_count, depth=depth, time_limit_ms=500, include_tree=False)
            st.apply_move(str(dec.selected_action))  # type: ignore[arg-type]
            lats.append(dec.decision_time_ms)
            chance_total += int(dec.diagnostics.get("chance_nodes", 0))
        scores.append(st.score)
        tiles.append(max_tile(st.board))

    return {
        "agent_id": agent_id,
        "depth": depth,
        "episodes": episodes,
        "seed": seed,
        "mean_score": round(statistics.mean(scores), 1),
        "median_score": round(statistics.median(scores), 1),
        "max_score": max(scores),
        "highest_tile": max(tiles),
        "tile_distribution": {str(k): v for k, v in sorted(Counter(tiles).items())},
        "mean_latency_ms": round(statistics.mean(lats), 2) if lats else 0.0,
        "total_chance_nodes": chance_total,
    }


def main() -> None:
    out_dir = ROOT / "experiments" / "reports"
    out_dir.mkdir(parents=True, exist_ok=True)

    othello_report = [
        run_othello_pair("oth_greedy", "oth_random", matches=10, seed=5001),
        run_othello_pair("oth_heuristic", "oth_greedy", matches=10, seed=5002),
        run_othello_pair("oth_alphabeta", "oth_greedy", matches=6, seed=5003, depth=2),
        run_othello_pair("oth_mcts", "oth_random", matches=6, seed=5004, sims=80),
        run_othello_pair("oth_mcts", "oth_greedy", matches=6, seed=5005, sims=80),
    ]
    game2048_report = [
        run_2048_eval("g2048_random", episodes=12, seed=7001, depth=0),
        run_2048_eval("g2048_greedy", episodes=12, seed=7001, depth=1),
        run_2048_eval("g2048_heuristic", episodes=12, seed=7001, depth=1),
        run_2048_eval("g2048_expectimax", episodes=6, seed=7001, depth=2),
    ]

    (out_dir / "othello_v2_report.json").write_text(json.dumps(othello_report, indent=2), encoding="utf-8")
    (out_dir / "game2048_v2_report.json").write_text(json.dumps(game2048_report, indent=2), encoding="utf-8")

    print("OTHELLO:")
    print(json.dumps(othello_report, indent=2))
    print("\n2048:")
    print(json.dumps(game2048_report, indent=2))


if __name__ == "__main__":
    main()
