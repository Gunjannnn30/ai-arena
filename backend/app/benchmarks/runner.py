from __future__ import annotations

import math
import statistics
import threading
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.gridworld_agents import (
    run_astar_gridworld,
    run_bfs_gridworld,
    run_qlearning_policy,
    run_random_gridworld,
)
from app.agents.mcts.othello_agents import parse_move_key
from app.agents.registry import get_2048_agent, get_connect_four_agent, get_othello_agent
from app.config import get_settings
from app.database import SessionLocal
from app.games.connect_four.engine import ConnectFourState
from app.games.game2048.engine import Direction, Game2048State, max_tile
from app.games.gridworld.maps import generate_seeded_map, get_heldout_eval_maps, get_preset_maps
from app.games.othello.engine import OthelloState
from app.learning.q_learning import load_artifact
from app.models.entities import BenchmarkResult, BenchmarkRun, GridWorldMapRecord, ModelArtifact

_EXECUTOR = ThreadPoolExecutor(max_workers=2, thread_name_prefix="ai-arena-bench")
_ACTIVE_JOBS_LOCK = threading.Lock()
_ACTIVE_JOB_COUNT = 0

DEFAULT_QTABLE_PATH = Path(__file__).resolve().parents[2] / "artifacts" / "qtable_8x8_v1.json"


def wilson_ci_95(successes: int, total: int) -> tuple[float, float]:
    """95% Wilson score confidence interval for a binomial proportion."""
    if total <= 0:
        return (0.0, 0.0)
    z = 1.95996
    p = successes / total
    denom = 1.0 + (z * z) / total
    center = (p + (z * z) / (2.0 * total)) / denom
    margin = (z * math.sqrt((p * (1.0 - p) + (z * z) / (4.0 * total)) / total)) / denom
    return (round(max(0.0, center - margin), 4), round(min(1.0, center + margin), 4))


def percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    k = (len(s) - 1) * (pct / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return round(s[int(k)], 3)
    return round(s[f] * (c - k) + s[c] * (k - f), 3)


def _load_qtable(db: Session) -> tuple[dict, dict]:
    art = db.scalar(select(ModelArtifact).order_by(ModelArtifact.created_at.desc()))
    if art and art.payload_json:
        return art.payload_json.get("q_table", {}), art.payload_json
    if DEFAULT_QTABLE_PATH.exists():
        data = load_artifact(DEFAULT_QTABLE_PATH)
        return data.get("q_table", {}), data
    return {}, {}


def execute_connect_four_benchmark(
    *,
    run_id: str,
    agent_a_id: str,
    agent_b_id: str,
    total_matches: int,
    seed: int,
    depth_a: int,
    depth_b: int,
    time_limit_ms: int,
    db: Session,
) -> dict[str, Any]:
    agent_a = get_connect_four_agent(agent_a_id)
    agent_b = get_connect_four_agent(agent_b_id)

    wins_a = 0
    wins_b = 0
    draws = 0
    timeouts = 0
    invalid_moves = 0
    latencies_a: list[float] = []
    latencies_b: list[float] = []
    nodes_a_total = 0
    pruned_a_total = 0
    nodes_b_total = 0
    pruned_b_total = 0
    results_batch: list[BenchmarkResult] = []
    cancelled = False

    for i in range(total_matches):
        # Periodically check cancellation flag
        if i % 5 == 0:
            run_obj = db.get(BenchmarkRun, run_id)
            if run_obj:
                db.refresh(run_obj)
            if run_obj and run_obj.cancel_requested:
                cancelled = True
                break

        # Alternate first player every match to remove first-mover bias
        a_is_first = (i % 2 == 0)
        p1_id, p2_id = (agent_a_id, agent_b_id) if a_is_first else (agent_b_id, agent_a_id)
        p1_agent, p2_agent = (agent_a, agent_b) if a_is_first else (agent_b, agent_a)
        p1_depth, p2_depth = (depth_a, depth_b) if a_is_first else (depth_b, depth_a)

        state = ConnectFourState()
        match_lat_a: list[float] = []
        match_lat_b: list[float] = []
        m_nodes_a = 0
        m_pruned_a = 0
        m_nodes_b = 0
        m_pruned_b = 0
        m_timeout = False
        m_invalid = False
        match_seed = seed + i * 101

        while not state.is_terminal:
            is_p1 = state.current_player == 1
            cur_agent = p1_agent if is_p1 else p2_agent
            cur_depth = p1_depth if is_p1 else p2_depth
            is_agent_a = (is_p1 and a_is_first) or (not is_p1 and not a_is_first)

            try:
                dec = cur_agent.choose_move(
                    state,
                    seed=match_seed + state.move_count,
                    depth=cur_depth,
                    time_limit_ms=time_limit_ms,
                    include_tree=False,
                )
                if dec.timed_out:
                    m_timeout = True
                if dec.invalid_output:
                    m_invalid = True
                col = int(dec.selected_action)
                state.apply_move(col)

                if is_agent_a:
                    match_lat_a.append(dec.decision_time_ms)
                    latencies_a.append(dec.decision_time_ms)
                    m_nodes_a += dec.nodes_expanded
                    m_pruned_a += dec.nodes_pruned
                else:
                    match_lat_b.append(dec.decision_time_ms)
                    latencies_b.append(dec.decision_time_ms)
                    m_nodes_b += dec.nodes_expanded
                    m_pruned_b += dec.nodes_pruned
            except Exception:
                m_invalid = True
                # Forfeit move on unrecoverable illegal/provider failure
                winner_forfeit = 2 if state.current_player == 1 else 1
                state.status = "player_1_win" if winner_forfeit == 1 else "player_2_win"
                break

        if m_timeout:
            timeouts += 1
        if m_invalid:
            invalid_moves += 1

        nodes_a_total += m_nodes_a
        pruned_a_total += m_pruned_a
        nodes_b_total += m_nodes_b
        pruned_b_total += m_pruned_b

        if state.status == "draw":
            outcome = "draw"
            winner_agent = None
            draws += 1
        else:
            p1_won = state.status == "player_1_win"
            winner_agent = p1_id if p1_won else p2_id
            if (p1_won and a_is_first) or (not p1_won and not a_is_first):
                outcome = "agent_a_win"
                wins_a += 1
            else:
                outcome = "agent_b_win"
                wins_b += 1

        results_batch.append(
            BenchmarkResult(
                run_id=run_id,
                match_index=i + 1,
                first_player_agent=p1_id,
                second_player_agent=p2_id,
                winner_agent=winner_agent,
                outcome=outcome,
                steps=state.move_count,
                mean_latency_a_ms=round(statistics.mean(match_lat_a), 3) if match_lat_a else 0.0,
                mean_latency_b_ms=round(statistics.mean(match_lat_b), 3) if match_lat_b else 0.0,
                nodes_a=m_nodes_a,
                nodes_pruned_a=m_pruned_a,
                nodes_b=m_nodes_b,
                nodes_pruned_b=m_pruned_b,
                timed_out=m_timeout,
                invalid_move=m_invalid,
                details_json={"seed": match_seed, "a_is_first": a_is_first},
            )
        )

        # Flush progress in chunks for responsive UI polling
        if len(results_batch) >= 5 or i == total_matches - 1:
            db.add_all(results_batch)
            results_batch.clear()
            run_row = db.get(BenchmarkRun, run_id)
            if run_row:
                run_row.completed_matches = i + 1
            db.commit()

    if results_batch:
        db.add_all(results_batch)
        db.commit()

    played = wins_a + wins_b + draws
    ci_low, ci_high = wilson_ci_95(wins_a, played)
    ci_b_low, ci_b_high = wilson_ci_95(wins_b, played)
    total_considered_a = nodes_a_total + pruned_a_total
    total_considered_b = nodes_b_total + pruned_b_total

    summary = {
        "game": "connect_four",
        "sample_size": played,
        "requested_matches": total_matches,
        "cancelled": cancelled,
        "alternated_positions": True,
        "seed": seed,
        "agent_a": {
            "id": agent_a_id,
            "version": agent_a.version,
            "depth": depth_a,
            "wins": wins_a,
            "losses": wins_b,
            "draws": draws,
            "win_rate": round(wins_a / played, 4) if played else 0.0,
            "win_rate_ci_95": [ci_low, ci_high],
            "mean_latency_ms": round(statistics.mean(latencies_a), 3) if latencies_a else 0.0,
            "median_latency_ms": percentile(latencies_a, 50),
            "p95_latency_ms": percentile(latencies_a, 95),
            "nodes_explored": nodes_a_total,
            "nodes_pruned": pruned_a_total,
            "pruning_ratio": round(pruned_a_total / total_considered_a, 4) if total_considered_a else 0.0,
        },
        "agent_b": {
            "id": agent_b_id,
            "version": agent_b.version,
            "depth": depth_b,
            "wins": wins_b,
            "losses": wins_a,
            "draws": draws,
            "win_rate": round(wins_b / played, 4) if played else 0.0,
            "win_rate_ci_95": [ci_b_low, ci_b_high],
            "mean_latency_ms": round(statistics.mean(latencies_b), 3) if latencies_b else 0.0,
            "median_latency_ms": percentile(latencies_b, 50),
            "p95_latency_ms": percentile(latencies_b, 95),
            "nodes_explored": nodes_b_total,
            "nodes_pruned": pruned_b_total,
            "pruning_ratio": round(pruned_b_total / total_considered_b, 4) if total_considered_b else 0.0,
        },
        "timeout_rate": round(timeouts / played, 4) if played else 0.0,
        "invalid_move_rate": round(invalid_moves / played, 4) if played else 0.0,
        "methodology_notes": [
            "Players alternate going first on every match to cancel Connect Four's first-mover advantage.",
            "Minimax and Alpha-Beta share identical center-first move ordering and static evaluation.",
            "95% confidence intervals use the Wilson score interval for binomial win rates.",
        ],
        "limitations": [
            "Deterministic agents produce identical games for identical seeds.",
            "Latency reflects single-threaded CPU execution under server load.",
        ],
    }
    return summary


def execute_gridworld_benchmark(
    *,
    run_id: str,
    agent_a_id: str,
    total_episodes: int,
    seed: int,
    grid_size: int,
    grid_map_id: str | None,
    db: Session,
) -> dict[str, Any]:
    q_table, art_meta = _load_qtable(db)
    preset_lookup = {m.map_id: m for m in [*get_preset_maps(), *get_heldout_eval_maps()]}

    fixed_map = preset_lookup.get(grid_map_id) if grid_map_id else None
    if not fixed_map and grid_map_id:
        rec = db.get(GridWorldMapRecord, grid_map_id)
        if rec:
            fixed_map = generate_seeded_map(size=rec.size, seed=rec.seed or seed, name=rec.name, map_id=rec.id)

    successes = 0
    timeouts = 0
    steps_list: list[int] = []
    rewards_list: list[float] = []
    path_lengths: list[int] = []
    latencies: list[float] = []
    nodes_total = 0
    results_batch: list[BenchmarkResult] = []
    cancelled = False

    for i in range(total_episodes):
        if i % 10 == 0:
            run_obj = db.get(BenchmarkRun, run_id)
            if run_obj and run_obj.cancel_requested:
                cancelled = True
                break

        ep_seed = seed + i * 37
        gmap = fixed_map if fixed_map else generate_seeded_map(size=grid_size, seed=ep_seed, split="eval")

        if agent_a_id == "gw_random":
            res = run_random_gridworld(gmap, seed=ep_seed)
        elif agent_a_id == "gw_bfs":
            res = run_bfs_gridworld(gmap)
        elif agent_a_id == "gw_astar":
            res = run_astar_gridworld(gmap, hazard_aware=True)
        elif agent_a_id == "gw_qlearning":
            res = run_qlearning_policy(gmap, q_table, epsilon=0.0, seed=ep_seed, artifact_meta=art_meta)
        else:
            raise ValueError(f"Unknown GridWorld agent: '{agent_a_id}'.")

        if res.success:
            successes += 1
        if res.timed_out:
            timeouts += 1
        steps_list.append(res.steps)
        rewards_list.append(res.cumulative_reward)
        path_lengths.append(res.path_length)
        latencies.append(res.decision_time_ms)
        nodes_total += res.visited_count

        results_batch.append(
            BenchmarkResult(
                run_id=run_id,
                match_index=i + 1,
                first_player_agent=agent_a_id,
                second_player_agent=None,
                winner_agent=agent_a_id if res.success else None,
                outcome="success" if res.success else "fail",
                steps=res.steps,
                reward=res.cumulative_reward,
                mean_latency_a_ms=res.decision_time_ms,
                nodes_a=res.visited_count,
                timed_out=res.timed_out,
                details_json={"map_id": gmap.map_id, "seed": ep_seed, "shortest_path": gmap.shortest_path_length()},
            )
        )

        if len(results_batch) >= 10 or i == total_episodes - 1:
            db.add_all(results_batch)
            results_batch.clear()
            run_row = db.get(BenchmarkRun, run_id)
            if run_row:
                run_row.completed_matches = i + 1
            db.commit()

    if results_batch:
        db.add_all(results_batch)
        db.commit()

    played = len(steps_list)
    ci_low, ci_high = wilson_ci_95(successes, played)
    info_access = "known_map" if agent_a_id in ("gw_bfs", "gw_astar") else "interaction_only"
    summary = {
        "game": "gridworld",
        "sample_size": played,
        "requested_matches": total_episodes,
        "cancelled": cancelled,
        "seed": seed,
        "info_access": info_access,
        "grid_size": fixed_map.size if fixed_map else grid_size,
        "fixed_map_id": fixed_map.map_id if fixed_map else None,
        "agent_a": {
            "id": agent_a_id,
            "info_access": info_access,
            "successes": successes,
            "success_rate": round(successes / played, 4) if played else 0.0,
            "success_rate_ci_95": [ci_low, ci_high],
            "mean_steps": round(statistics.mean(steps_list), 2) if steps_list else 0.0,
            "mean_reward": round(statistics.mean(rewards_list), 4) if rewards_list else 0.0,
            "mean_path_length": round(statistics.mean(path_lengths), 2) if path_lengths else 0.0,
            "mean_latency_ms": round(statistics.mean(latencies), 3) if latencies else 0.0,
            "median_latency_ms": percentile(latencies, 50),
            "p95_latency_ms": percentile(latencies, 95),
            "nodes_explored": nodes_total,
            "training_episodes": art_meta.get("config", {}).get("episodes") if agent_a_id == "gw_qlearning" else 0,
        },
        "timeout_rate": round(timeouts / played, 4) if played else 0.0,
        "methodology_notes": [
            "BFS and A* have full map visibility (planners), whereas Random and Q-learning act purely via state-action policy.",
            "Held-out procedural maps are strictly separated from the canonical Q-learning training map.",
        ],
    }
    return summary


def execute_othello_benchmark(
    *,
    run_id: str,
    agent_a_id: str,
    agent_b_id: str,
    total_matches: int,
    seed: int,
    depth_a: int,
    depth_b: int,
    simulations_a: int,
    simulations_b: int,
    time_limit_ms: int,
    db: Session,
) -> dict[str, Any]:
    agent_a = get_othello_agent(agent_a_id)
    agent_b = get_othello_agent(agent_b_id)

    wins_a = wins_b = draws = timeouts = 0
    latencies_a: list[float] = []
    latencies_b: list[float] = []
    nodes_a_total = nodes_b_total = sims_a_total = sims_b_total = 0
    batch: list[BenchmarkResult] = []
    cancelled = False

    for i in range(total_matches):
        if i % 4 == 0:
            run_obj = db.get(BenchmarkRun, run_id)
            if run_obj:
                db.refresh(run_obj)
            if run_obj and run_obj.cancel_requested:
                cancelled = True
                break

        a_is_first = (i % 2 == 0)
        p1_id, p2_id = (agent_a_id, agent_b_id) if a_is_first else (agent_b_id, agent_a_id)
        p1_agent, p2_agent = (agent_a, agent_b) if a_is_first else (agent_b, agent_a)
        p1_depth, p2_depth = (depth_a, depth_b) if a_is_first else (depth_b, depth_a)
        p1_sims, p2_sims = (simulations_a, simulations_b) if a_is_first else (simulations_b, simulations_a)

        state = OthelloState()
        mlat_a: list[float] = []
        mlat_b: list[float] = []
        mn_a = mn_b = ms_a = ms_b = 0
        m_timeout = False
        match_seed = seed + i * 131

        while not state.is_terminal:
            is_p1 = state.current_player == 1
            cur_agent = p1_agent if is_p1 else p2_agent
            cur_depth = p1_depth if is_p1 else p2_depth
            cur_sims = p1_sims if is_p1 else p2_sims
            is_a = (is_p1 and a_is_first) or (not is_p1 and not a_is_first)

            dec = cur_agent.choose_move(
                state,
                seed=match_seed + state.move_count,
                depth=cur_depth,
                simulations=cur_sims,
                time_limit_ms=time_limit_ms,
                include_tree=False,
            )
            if dec.timed_out:
                m_timeout = True
            r, c = parse_move_key(str(dec.selected_action))
            state.apply_move(r, c, actor_id=cur_agent.agent_id)
            sims_done = int(dec.diagnostics.get("simulations_completed", 0))

            if is_a:
                mlat_a.append(dec.decision_time_ms)
                latencies_a.append(dec.decision_time_ms)
                mn_a += dec.nodes_expanded
                ms_a += sims_done
            else:
                mlat_b.append(dec.decision_time_ms)
                latencies_b.append(dec.decision_time_ms)
                mn_b += dec.nodes_expanded
                ms_b += sims_done

        if m_timeout:
            timeouts += 1
        nodes_a_total += mn_a
        nodes_b_total += mn_b
        sims_a_total += ms_a
        sims_b_total += ms_b

        p1_discs, p2_discs = state.disc_counts()
        if state.status == "draw":
            outcome = "draw"
            winner = None
            draws += 1
        else:
            p1_won = state.status == "player_1_win"
            winner = p1_id if p1_won else p2_id
            if (p1_won and a_is_first) or (not p1_won and not a_is_first):
                outcome = "agent_a_win"
                wins_a += 1
            else:
                outcome = "agent_b_win"
                wins_b += 1

        batch.append(
            BenchmarkResult(
                run_id=run_id,
                match_index=i + 1,
                first_player_agent=p1_id,
                second_player_agent=p2_id,
                winner_agent=winner,
                outcome=outcome,
                steps=state.move_count,
                reward=float(p1_discs - p2_discs) if a_is_first else float(p2_discs - p1_discs),
                mean_latency_a_ms=round(statistics.mean(mlat_a), 3) if mlat_a else 0.0,
                mean_latency_b_ms=round(statistics.mean(mlat_b), 3) if mlat_b else 0.0,
                nodes_a=mn_a,
                nodes_pruned_a=ms_a,
                nodes_b=mn_b,
                nodes_pruned_b=ms_b,
                timed_out=m_timeout,
                details_json={"seed": match_seed, "a_is_first": a_is_first, "p1_discs": p1_discs, "p2_discs": p2_discs},
            )
        )
        if len(batch) >= 4 or i == total_matches - 1:
            db.add_all(batch)
            batch.clear()
            run_row = db.get(BenchmarkRun, run_id)
            if run_row:
                run_row.completed_matches = i + 1
            db.commit()

    played = wins_a + wins_b + draws
    return {
        "game": "othello",
        "sample_size": played,
        "requested_matches": total_matches,
        "cancelled": cancelled,
        "alternated_positions": True,
        "opening": "standard_4_disc",
        "seed": seed,
        "agent_a": {
            "id": agent_a_id,
            "version": agent_a.version,
            "depth": depth_a,
            "simulations_per_move": simulations_a if agent_a_id == "oth_mcts" else 0,
            "wins": wins_a,
            "losses": wins_b,
            "draws": draws,
            "win_rate": round(wins_a / played, 4) if played else 0.0,
            "win_rate_ci_95": list(wilson_ci_95(wins_a, played)),
            "mean_latency_ms": round(statistics.mean(latencies_a), 3) if latencies_a else 0.0,
            "median_latency_ms": percentile(latencies_a, 50),
            "p95_latency_ms": percentile(latencies_a, 95),
            "nodes_explored": nodes_a_total,
            "simulations_total": sims_a_total,
        },
        "agent_b": {
            "id": agent_b_id,
            "version": agent_b.version,
            "depth": depth_b,
            "simulations_per_move": simulations_b if agent_b_id == "oth_mcts" else 0,
            "wins": wins_b,
            "losses": wins_a,
            "draws": draws,
            "win_rate": round(wins_b / played, 4) if played else 0.0,
            "win_rate_ci_95": list(wilson_ci_95(wins_b, played)),
            "mean_latency_ms": round(statistics.mean(latencies_b), 3) if latencies_b else 0.0,
            "median_latency_ms": percentile(latencies_b, 50),
            "p95_latency_ms": percentile(latencies_b, 95),
            "nodes_explored": nodes_b_total,
            "simulations_total": sims_b_total,
        },
        "timeout_rate": round(timeouts / played, 4) if played else 0.0,
        "methodology_notes": [
            "Players alternate Black (first) and White (second) every match from the standard 4-disc opening.",
            "MCTS uses uniform random rollouts (not trained RL); values reflect empirical rollout estimators.",
            "95% confidence intervals use the Wilson score interval for binomial proportions.",
        ],
    }


def execute_2048_benchmark(
    *,
    run_id: str,
    agent_a_id: str,
    total_episodes: int,
    seed: int,
    depth_a: int,
    time_limit_ms: int,
    db: Session,
) -> dict[str, Any]:
    agent = get_2048_agent(agent_a_id)
    scores: list[int] = []
    moves_list: list[int] = []
    tiles: list[int] = []
    latencies: list[float] = []
    nodes_total = chance_total = timeouts = reached_2048 = 0
    batch: list[BenchmarkResult] = []
    cancelled = False

    for i in range(total_episodes):
        if i % 4 == 0:
            run_obj = db.get(BenchmarkRun, run_id)
            if run_obj:
                db.refresh(run_obj)
            if run_obj and run_obj.cancel_requested:
                cancelled = True
                break

        ep_seed = seed + i * 53
        state = Game2048State.new_game(seed=ep_seed)
        ep_lat: list[float] = []
        ep_nodes = ep_chance = 0
        ep_timeout = False
        # Cap moves per episode to stay cleanly inside serverless budgets
        max_moves = 650

        while state.status == "in_progress" and state.move_count < max_moves:
            dec = agent.choose_move(
                state,
                seed=ep_seed + state.move_count,
                depth=depth_a,
                time_limit_ms=min(time_limit_ms, 500),
                include_tree=False,
            )
            if dec.timed_out:
                ep_timeout = True
            direction: Direction = str(dec.selected_action)  # type: ignore[assignment]
            state.apply_move(direction, actor_id=agent_a_id)
            ep_lat.append(dec.decision_time_ms)
            latencies.append(dec.decision_time_ms)
            ep_nodes += dec.nodes_expanded
            ep_chance += int(dec.diagnostics.get("chance_nodes", 0))

        peak = max_tile(state.board)
        if peak >= 2048:
            reached_2048 += 1
        if ep_timeout:
            timeouts += 1
        scores.append(state.score)
        moves_list.append(state.move_count)
        tiles.append(peak)
        nodes_total += ep_nodes
        chance_total += ep_chance

        batch.append(
            BenchmarkResult(
                run_id=run_id,
                match_index=i + 1,
                first_player_agent=agent_a_id,
                second_player_agent=None,
                winner_agent=agent_a_id if peak >= 2048 else None,
                outcome="success" if peak >= 2048 else "complete",
                steps=state.move_count,
                reward=float(state.score),
                mean_latency_a_ms=round(statistics.mean(ep_lat), 3) if ep_lat else 0.0,
                nodes_a=ep_nodes,
                nodes_pruned_a=ep_chance,
                timed_out=ep_timeout,
                details_json={"seed": ep_seed, "max_tile": peak},
            )
        )
        if len(batch) >= 4 or i == total_episodes - 1:
            db.add_all(batch)
            batch.clear()
            run_row = db.get(BenchmarkRun, run_id)
            if run_row:
                run_row.completed_matches = i + 1
            db.commit()

    played = len(scores)
    tile_dist = {str(k): v for k, v in sorted(Counter(tiles).items())}
    return {
        "game": "2048",
        "sample_size": played,
        "requested_matches": total_episodes,
        "cancelled": cancelled,
        "seed": seed,
        "agent_a": {
            "id": agent_a_id,
            "version": agent.version,
            "depth": depth_a,
            "mean_score": round(statistics.mean(scores), 1) if scores else 0.0,
            "median_score": round(statistics.median(scores), 1) if scores else 0.0,
            "max_score": max(scores) if scores else 0,
            "highest_tile_observed": max(tiles) if tiles else 0,
            "max_tile_distribution": tile_dist,
            "rate_2048": round(reached_2048 / played, 4) if played else 0.0,
            "rate_2048_ci_95": list(wilson_ci_95(reached_2048, played)),
            "mean_moves": round(statistics.mean(moves_list), 1) if moves_list else 0.0,
            "mean_latency_ms": round(statistics.mean(latencies), 3) if latencies else 0.0,
            "median_latency_ms": percentile(latencies, 50),
            "p95_latency_ms": percentile(latencies, 95),
            "nodes_explored": nodes_total,
            "chance_nodes": chance_total,
        },
        "timeout_rate": round(timeouts / played, 4) if played else 0.0,
        "methodology_notes": [
            "Episodes use paired seeds (seed + i * 53); once agents choose different moves, spawned tiles diverge stochastically.",
            "Expectimax chance nodes weight tile 2 (90%) and tile 4 (10%); empty-cell branching caps are disclosed.",
        ],
    }


def _run_job(run_id: str) -> None:
    global _ACTIVE_JOB_COUNT
    db = SessionLocal()
    try:
        run = db.get(BenchmarkRun, run_id)
        if not run:
            return
        run.status = "running"
        run.started_at = datetime.now(UTC)
        db.commit()

        cfg = run.config_json or {}
        if run.game == "connect_four":
            summary = execute_connect_four_benchmark(
                run_id=run_id,
                agent_a_id=run.agent_a,
                agent_b_id=run.agent_b or "c4_random",
                total_matches=run.total_matches,
                seed=run.seed,
                depth_a=int(cfg.get("depth_a", 3)),
                depth_b=int(cfg.get("depth_b", 3)),
                time_limit_ms=int(cfg.get("time_limit_ms", 1500)),
                db=db,
            )
        elif run.game == "othello":
            summary = execute_othello_benchmark(
                run_id=run_id,
                agent_a_id=run.agent_a,
                agent_b_id=run.agent_b or "oth_random",
                total_matches=run.total_matches,
                seed=run.seed,
                depth_a=int(cfg.get("depth_a", 2)),
                depth_b=int(cfg.get("depth_b", 2)),
                simulations_a=int(cfg.get("simulations_a", 80)),
                simulations_b=int(cfg.get("simulations_b", 80)),
                time_limit_ms=int(cfg.get("time_limit_ms", 1500)),
                db=db,
            )
        elif run.game == "2048":
            summary = execute_2048_benchmark(
                run_id=run_id,
                agent_a_id=run.agent_a,
                total_episodes=run.total_matches,
                seed=run.seed,
                depth_a=int(cfg.get("depth_a", 2)),
                time_limit_ms=int(cfg.get("time_limit_ms", 500)),
                db=db,
            )
        else:
            summary = execute_gridworld_benchmark(
                run_id=run_id,
                agent_a_id=run.agent_a,
                total_episodes=run.total_matches,
                seed=run.seed,
                grid_size=int(cfg.get("grid_size", 8)),
                grid_map_id=cfg.get("grid_map_id"),
                db=db,
            )

        run = db.get(BenchmarkRun, run_id)
        if run:
            run.summary_json = summary
            run.status = "cancelled" if summary.get("cancelled") else "completed"
            run.completed_at = datetime.now(UTC)
            db.commit()
    except Exception as exc:
        run = db.get(BenchmarkRun, run_id)
        if run:
            run.status = "failed"
            run.error_message = f"{type(exc).__name__}: {exc}"
            run.completed_at = datetime.now(UTC)
            db.commit()
    finally:
        db.close()
        with _ACTIVE_JOBS_LOCK:
            _ACTIVE_JOB_COUNT = max(0, _ACTIVE_JOB_COUNT - 1)


def submit_benchmark_job(run_id: str) -> None:
    import os

    # Serverless environments (e.g., Vercel) freeze background threads after returning
    # the HTTP response, so execute bounded jobs inline within the request lifecycle.
    if os.environ.get("VERCEL"):
        _run_job(run_id)
        return

    global _ACTIVE_JOB_COUNT
    settings = get_settings()
    with _ACTIVE_JOBS_LOCK:
        if settings.max_concurrent_jobs <= _ACTIVE_JOB_COUNT:
            raise RuntimeError(
                f"Benchmark queue busy ({_ACTIVE_JOB_COUNT}/{settings.max_concurrent_jobs} active jobs). "
                "Please wait a few seconds and retry."
            )
        _ACTIVE_JOB_COUNT += 1
    _EXECUTOR.submit(_run_job, run_id)


def run_benchmark_sync_for_seed(run_id: str) -> None:
    """Used only by controlled seeding/testing scripts."""
    _run_job(run_id)
