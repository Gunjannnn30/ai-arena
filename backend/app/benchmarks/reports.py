from __future__ import annotations

import csv
import io
import json
from typing import Any

from app.models.entities import BenchmarkResult, BenchmarkRun


def export_benchmark_json(run: BenchmarkRun, results: list[BenchmarkResult]) -> str:
    payload = {
        "benchmark_id": run.id,
        "name": run.name,
        "game": run.game,
        "status": run.status,
        "seed": run.seed,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "completed_at": run.completed_at.isoformat() if run.completed_at else None,
        "config": run.config_json,
        "summary": run.summary_json,
        "results": [
            {
                "match_index": r.match_index,
                "first_player_agent": r.first_player_agent,
                "second_player_agent": r.second_player_agent,
                "winner_agent": r.winner_agent,
                "outcome": r.outcome,
                "steps": r.steps,
                "reward": r.reward,
                "mean_latency_a_ms": r.mean_latency_a_ms,
                "mean_latency_b_ms": r.mean_latency_b_ms,
                "nodes_a": r.nodes_a,
                "nodes_pruned_a": r.nodes_pruned_a,
                "nodes_b": r.nodes_b,
                "nodes_pruned_b": r.nodes_pruned_b,
                "timed_out": r.timed_out,
                "invalid_move": r.invalid_move,
            }
            for r in results
        ],
    }
    return json.dumps(payload, indent=2)


def export_benchmark_csv(results: list[BenchmarkResult]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "match_index",
            "first_player_agent",
            "second_player_agent",
            "winner_agent",
            "outcome",
            "steps",
            "reward",
            "mean_latency_a_ms",
            "mean_latency_b_ms",
            "nodes_a",
            "nodes_pruned_a",
            "nodes_b",
            "nodes_pruned_b",
            "timed_out",
            "invalid_move",
        ]
    )
    for r in results:
        writer.writerow(
            [
                r.match_index,
                r.first_player_agent,
                r.second_player_agent or "",
                r.winner_agent or "",
                r.outcome,
                r.steps,
                "" if r.reward is None else r.reward,
                r.mean_latency_a_ms,
                r.mean_latency_b_ms,
                r.nodes_a,
                r.nodes_pruned_a,
                r.nodes_b,
                r.nodes_pruned_b,
                r.timed_out,
                r.invalid_move,
            ]
        )
    return buf.getvalue()


def export_benchmark_markdown(run: BenchmarkRun) -> str:
    summary: dict[str, Any] = run.summary_json or {}
    lines = [
        f"# AI Arena Benchmark Report: {run.name}",
        "",
        f"- **Run ID:** `{run.id}`",
        f"- **Game:** `{run.game}`",
        f"- **Status:** `{run.status}`",
        f"- **Seed:** `{run.seed}`",
        f"- **Sample Size:** `{summary.get('sample_size', run.completed_matches)}` / `{run.total_matches}`",
        f"- **Completed At:** `{run.completed_at.isoformat() if run.completed_at else 'n/a'}`",
        "",
    ]

    if run.game in ("connect_four", "othello"):
        a = summary.get("agent_a", {})
        b = summary.get("agent_b", {})
        lines.extend(
            [
                "## Head-to-Head Summary",
                "",
                "| Metric | Agent A (`" + str(a.get("id", run.agent_a)) + "`) | Agent B (`" + str(b.get("id", run.agent_b)) + "`) |",
                "|---|---|---|",
                f"| Depth | {a.get('depth', 'n/a')} | {b.get('depth', 'n/a')} |",
                f"| Wins / Losses / Draws | {a.get('wins', 0)} / {a.get('losses', 0)} / {a.get('draws', 0)} | {b.get('wins', 0)} / {b.get('losses', 0)} / {b.get('draws', 0)} |",
                f"| Win Rate (95% Wilson CI) | {a.get('win_rate', 0):.1%} {a.get('win_rate_ci_95', [])} | {b.get('win_rate', 0):.1%} {b.get('win_rate_ci_95', [])} |",
                f"| Mean / Median / P95 Latency (ms) | {a.get('mean_latency_ms', 0)} / {a.get('median_latency_ms', 0)} / {a.get('p95_latency_ms', 0)} | {b.get('mean_latency_ms', 0)} / {b.get('median_latency_ms', 0)} / {b.get('p95_latency_ms', 0)} |",
                f"| Nodes Explored | {a.get('nodes_explored', 0):,} | {b.get('nodes_explored', 0):,} |",
            ]
        )
        if run.game == "connect_four":
            lines.extend(
                [
                    f"| Nodes Pruned | {a.get('nodes_pruned', 0):,} | {b.get('nodes_pruned', 0):,} |",
                    f"| Pruning Ratio | {a.get('pruning_ratio', 0):.1%} | {b.get('pruning_ratio', 0):.1%} |",
                ]
            )
        else:
            lines.append(
                f"| Simulations Total | {a.get('simulations_total', 0):,} | {b.get('simulations_total', 0):,} |"
            )
        lines.extend(
            [
                "",
                f"- **Timeout Rate:** {summary.get('timeout_rate', 0):.2%}",
            ]
        )
    elif run.game == "2048":
        a = summary.get("agent_a", {})
        lines.extend(
            [
                "## 2048 Stochastic Evaluation Summary",
                "",
                "| Metric | Value |",
                "|---|---|",
                f"| Agent | `{a.get('id', run.agent_a)}` |",
                f"| Depth | `{a.get('depth', 'n/a')}` |",
                f"| Mean / Median / Max Score | {a.get('mean_score', 0)} / {a.get('median_score', 0)} / {a.get('max_score', 0)} |",
                f"| Highest Tile Observed | {a.get('highest_tile_observed', 0)} |",
                f"| 2048 Achievement Rate (95% CI) | {a.get('rate_2048', 0):.1%} {a.get('rate_2048_ci_95', [])} |",
                f"| Mean Moves | {a.get('mean_moves', 0)} |",
                f"| Mean / P95 Latency (ms) | {a.get('mean_latency_ms', 0)} / {a.get('p95_latency_ms', 0)} |",
                f"| Search Nodes / Chance Nodes | {a.get('nodes_explored', 0):,} / {a.get('chance_nodes', 0):,} |",
                f"| Tile Distribution | `{a.get('max_tile_distribution', {})}` |",
            ]
        )
    else:
        a = summary.get("agent_a", {})
        lines.extend(
            [
                "## GridWorld Evaluation Summary",
                "",
                "| Metric | Value |",
                "|---|---|",
                f"| Agent | `{a.get('id', run.agent_a)}` |",
                f"| Information Access | `{a.get('info_access', 'n/a')}` |",
                f"| Success Rate (95% Wilson CI) | {a.get('success_rate', 0):.1%} {a.get('success_rate_ci_95', [])} |",
                f"| Mean Steps | {a.get('mean_steps', 0)} |",
                f"| Mean Episode Reward | {a.get('mean_reward', 0)} |",
                f"| Mean Path Length | {a.get('mean_path_length', 0)} |",
                f"| Mean / P95 Latency (ms) | {a.get('mean_latency_ms', 0)} / {a.get('p95_latency_ms', 0)} |",
                f"| Timeout Rate | {summary.get('timeout_rate', 0):.2%} |",
            ]
        )

    notes = summary.get("methodology_notes", [])
    if notes:
        lines.extend(["", "## Methodology Notes", ""])
        lines.extend([f"- {n}" for n in notes])

    lims = summary.get("limitations", [])
    if lims:
        lines.extend(["", "## Limitations", ""])
        lines.extend([f"- {item}" for item in lims])

    return "\n".join(lines) + "\n"
