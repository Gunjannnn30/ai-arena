from __future__ import annotations

import math
import random
import time
from abc import ABC, abstractmethod

from app.agents.base import AgentDecision, EvaluatedMove, TreeNode
from app.games.game2048.engine import (
    SIZE,
    Direction,
    Game2048State,
    empty_cells,
    legal_directions,
    max_tile,
    preview_slide,
)

# Snake gradient weight matrix anchoring the max tile in top-left corner
SNAKE_WEIGHTS: tuple[tuple[float, ...], ...] = (
    (15.0, 14.0, 13.0, 12.0),
    ( 8.0,  9.0, 10.0, 11.0),
    ( 7.0,  6.0,  5.0,  4.0),
    ( 0.0,  1.0,  2.0,  3.0),
)


def _board_key(board: list[list[int]]) -> tuple[int, ...]:
    return tuple(v for row in board for v in row)


def evaluate_2048_board(board: list[list[int]]) -> float:
    """Feature-based static evaluator for 2048 using empty cells, smoothness, monotonicity, and corner anchor."""
    empties = 0
    gradient = 0.0
    smoothness = 0.0
    peak = 0
    peak_pos = (0, 0)

    for r in range(SIZE):
        for c in range(SIZE):
            v = board[r][c]
            if v == 0:
                empties += 1
                continue
            if v > peak:
                peak = v
                peak_pos = (r, c)
            lv = math.log2(v)
            gradient += lv * SNAKE_WEIGHTS[r][c]
            if c + 1 < SIZE and board[r][c + 1] > 0:
                smoothness -= abs(lv - math.log2(board[r][c + 1]))
            if r + 1 < SIZE and board[r + 1][c] > 0:
                smoothness -= abs(lv - math.log2(board[r + 1][c]))

    # Monotonicity along rows and columns (penalize direction reversals)
    mono_totals = [0.0, 0.0, 0.0, 0.0]  # left, right, up, down
    for r in range(SIZE):
        for c in range(SIZE - 1):
            cur = math.log2(board[r][c]) if board[r][c] else 0.0
            nxt = math.log2(board[r][c + 1]) if board[r][c + 1] else 0.0
            if cur > nxt:
                mono_totals[0] += nxt - cur
            else:
                mono_totals[1] += cur - nxt
    for c in range(SIZE):
        for r in range(SIZE - 1):
            cur = math.log2(board[r][c]) if board[r][c] else 0.0
            nxt = math.log2(board[r + 1][c]) if board[r + 1][c] else 0.0
            if cur > nxt:
                mono_totals[2] += nxt - cur
            else:
                mono_totals[3] += cur - nxt
    monotonicity = max(mono_totals[0], mono_totals[1]) + max(mono_totals[2], mono_totals[3])

    corner_bonus = 24.0 if peak_pos in ((0, 0), (0, 3), (3, 0), (3, 3)) else 0.0
    if peak_pos == (0, 0):
        corner_bonus += 12.0

    return empties * 12.0 + gradient * 1.15 + smoothness * 2.2 + monotonicity * 4.5 + corner_bonus


class Game2048Agent(ABC):
    agent_id: str
    algorithm: str
    version: str = "1.0.0"

    @abstractmethod
    def choose_move(
        self,
        state: Game2048State,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 1500,
        include_tree: bool = True,
    ) -> AgentDecision: ...


class Random2048Agent(Game2048Agent):
    agent_id = "g2048_random"
    algorithm = "seeded_random"

    def choose_move(
        self,
        state: Game2048State,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 1500,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal 2048 moves.")
        eff_seed = seed if seed is not None else state.seed
        rng = random.Random(eff_seed + state.move_count * 131)
        chosen = rng.choice(legal)
        dt = (time.perf_counter() - t0) * 1000.0
        evals = [
            EvaluatedMove(action=d, score=0.0, selected=(d == chosen), nodes=1 if d == chosen else 0)
            for d in legal
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=chosen,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=0,
            nodes_expanded=1,
            heuristic_score=0.0,
            evaluated_moves=evals,
            summary=f"Selected direction '{chosen}' uniformly at random (seed {eff_seed}).",
            configuration={"seed": eff_seed},
            diagnostics={"decision_nodes": 1, "chance_nodes": 0},
        )


class Greedy2048Agent(Game2048Agent):
    agent_id = "g2048_greedy"
    algorithm = "greedy_score"

    def choose_move(
        self,
        state: Game2048State,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 1500,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal 2048 moves.")
        scored: list[tuple[Direction, float, int]] = []
        for d in legal:
            nxt, gained, _ = preview_slide(state.board, d)
            scored.append((d, float(gained), len(empty_cells(nxt))))
        best = max(scored, key=lambda x: (x[1], x[2]))
        chosen = best[0]
        dt = (time.perf_counter() - t0) * 1000.0
        evals = [
            EvaluatedMove(
                action=d,
                score=sc,
                selected=(d == chosen),
                nodes=1,
                note=f"+{int(sc)} merge pts · {emp} empty",
            )
            for d, sc, emp in sorted(scored, key=lambda x: (-x[1], -x[2]))
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=chosen,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=1,
            nodes_expanded=len(legal),
            heuristic_score=best[1],
            evaluated_moves=evals,
            summary=f"Chose '{chosen}' for +{int(best[1])} immediate merge score ({best[2]} empty cells left).",
            configuration={"criterion": "max_immediate_merge_score"},
            diagnostics={"decision_nodes": len(legal), "chance_nodes": 0},
        )


class Heuristic2048Agent(Game2048Agent):
    agent_id = "g2048_heuristic"
    algorithm = "one_ply_heuristic"

    def choose_move(
        self,
        state: Game2048State,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 1500,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal 2048 moves.")
        scored: list[tuple[Direction, float]] = []
        for d in legal:
            nxt, gained, _ = preview_slide(state.board, d)
            val = evaluate_2048_board(nxt) + gained * 0.25
            scored.append((d, val))
        best = max(scored, key=lambda x: x[1])
        chosen = best[0]
        dt = (time.perf_counter() - t0) * 1000.0
        evals = [
            EvaluatedMove(
                action=d,
                score=val,
                selected=(d == chosen),
                nodes=1,
                note="Empty · smoothness · monotonicity · corner",
            )
            for d, val in sorted(scored, key=lambda x: -x[1])
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=chosen,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=1,
            nodes_expanded=len(legal),
            heuristic_score=best[1],
            evaluated_moves=evals,
            summary=f"Chose '{chosen}' (heuristic {best[1]:.1f}) balancing empty cells, smoothness, monotonicity, and corner anchor.",
            configuration={"features": ["empty_cells", "smoothness", "monotonicity", "corner_anchor"]},
            diagnostics={"decision_nodes": len(legal), "chance_nodes": 0},
        )


class _ExpectimaxBudget:
    def __init__(self, time_limit_ms: int, max_nodes: int, max_chance_cells: int, prob_two: float) -> None:
        self.deadline = time.perf_counter() + max(0.05, time_limit_ms / 1000.0)
        self.max_nodes = max_nodes
        self.max_chance_cells = max_chance_cells
        self.prob_two = prob_two
        self.decision_nodes = 0
        self.chance_nodes = 0
        self.cache_hits = 0
        self.sampling_applied = False
        self.timed_out = False
        self.cache: dict[tuple[tuple[int, ...], int, bool], float] = {}

    @property
    def total_nodes(self) -> int:
        return self.decision_nodes + self.chance_nodes

    def over_budget(self) -> bool:
        if self.total_nodes >= self.max_nodes:
            self.timed_out = True
            return True
        if self.total_nodes % 64 == 0 and time.perf_counter() >= self.deadline:
            self.timed_out = True
            return True
        return False


class Expectimax2048Agent(Game2048Agent):
    """Genuine Expectimax search alternating decision (MAX) and chance (E[spawn]) nodes.

    NOT ordinary minimax: chance nodes weight possible tile spawns by their actual
    probabilities (90% tile 2, 10% tile 4). When empty cells exceed `max_chance_cells`,
    probabilities are renormalized over a capped deterministic subset and disclosed explicitly.
    """

    agent_id = "g2048_expectimax"
    algorithm = "expectimax"

    def __init__(self, default_depth: int = 2, max_nodes: int = 1800, max_chance_cells: int = 6) -> None:
        self.default_depth = default_depth
        self.max_nodes = max_nodes
        self.max_chance_cells = max_chance_cells

    def choose_move(
        self,
        state: Game2048State,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 1500,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        target_depth = max(1, min(3, depth if depth is not None else self.default_depth))
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal 2048 moves.")

        budget = _ExpectimaxBudget(
            time_limit_ms=time_limit_ms,
            max_nodes=self.max_nodes,
            max_chance_cells=self.max_chance_cells,
            prob_two=state.prob_two,
        )

        evals: list[EvaluatedMove] = []
        tree_children: list[TreeNode] = []
        best_val = -math.inf
        best_dir = legal[0]

        for d in legal:
            before = budget.total_nodes
            nxt, gained, _ = preview_slide(state.board, d)
            exp_val = gained * 0.25 + self._chance_value(nxt, target_depth - 1, budget)
            used = budget.total_nodes - before
            evals.append(
                EvaluatedMove(
                    action=d,
                    score=exp_val,
                    nodes=used,
                    note=f"E[val] after chance nodes (+{gained} merge)",
                )
            )
            if include_tree:
                tree_children.append(
                    TreeNode(
                        id=f"exp-{d}",
                        depth=1,
                        action=d,
                        score=exp_val,
                        selected=False,
                        label=f"{d.upper()} · E[v]={exp_val:.1f}",
                    )
                )
            if exp_val > best_val:
                best_val = exp_val
                best_dir = d

        for ev in evals:
            ev.selected = ev.action == best_dir
        for ch in tree_children:
            ch.selected = ch.action == best_dir

        tree = (
            TreeNode(
                id="exp-root",
                depth=0,
                action=None,
                score=best_val,
                selected=True,
                label=f"Expectimax (depth {target_depth}, p(2)={state.prob_two:.1f})",
                children=tree_children,
            )
            if include_tree
            else None
        )

        dt = (time.perf_counter() - t0) * 1000.0
        approx_note = (
            f" Chance cells capped at {self.max_chance_cells} (renormalized subset)."
            if budget.sampling_applied
            else " Exact expectation over all empty cells."
        )
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=best_dir,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=target_depth,
            nodes_expanded=budget.total_nodes,
            nodes_pruned=0,
            heuristic_score=best_val,
            evaluated_moves=sorted(evals, key=lambda e: -e.score),
            decision_tree=tree,
            timed_out=budget.timed_out,
            summary=(
                f"Chose '{best_dir}' (E[value]={best_val:.1f}) over {budget.decision_nodes} decision and "
                f"{budget.chance_nodes} chance nodes at depth {target_depth}.{approx_note}"
            ),
            configuration={
                "depth": target_depth,
                "prob_two": state.prob_two,
                "prob_four": round(1.0 - state.prob_two, 2),
                "max_nodes": self.max_nodes,
                "max_chance_cells": self.max_chance_cells,
            },
            diagnostics={
                "decision_nodes": budget.decision_nodes,
                "chance_nodes": budget.chance_nodes,
                "cache_hits": budget.cache_hits,
                "chance_sampling_applied": budget.sampling_applied,
                "max_tile_before": max_tile(state.board),
            },
        )

    def _decision_value(self, board: list[list[int]], depth: int, budget: _ExpectimaxBudget) -> float:
        budget.decision_nodes += 1
        if depth <= 0 or budget.over_budget():
            return evaluate_2048_board(board)
        ckey = (_board_key(board), depth, True)
        if ckey in budget.cache:
            budget.cache_hits += 1
            return budget.cache[ckey]
        legal = legal_directions(board)
        if not legal:
            return -500.0 + evaluate_2048_board(board) * 0.1
        best = -math.inf
        for d in legal:
            nxt, gained, _ = preview_slide(board, d)
            val = gained * 0.25 + self._chance_value(nxt, depth - 1, budget)
            if val > best:
                best = val
        budget.cache[ckey] = best
        return best

    def _chance_value(self, board: list[list[int]], depth: int, budget: _ExpectimaxBudget) -> float:
        budget.chance_nodes += 1
        if depth <= 0 or budget.over_budget():
            return evaluate_2048_board(board)
        ckey = (_board_key(board), depth, False)
        if ckey in budget.cache:
            budget.cache_hits += 1
            return budget.cache[ckey]

        empties = empty_cells(board)
        if not empties:
            return evaluate_2048_board(board)

        if len(empties) > budget.max_chance_cells:
            budget.sampling_applied = True
            # Deterministic evenly spaced subset covering edges and interior
            step = len(empties) / budget.max_chance_cells
            cells = [empties[int(i * step)] for i in range(budget.max_chance_cells)]
        else:
            cells = empties

        weight_per_cell = 1.0 / len(cells)
        p2 = budget.prob_two
        p4 = 1.0 - p2
        expected = 0.0

        for r, c in cells:
            board[r][c] = 2
            v2 = self._decision_value(board, depth, budget)
            expected += weight_per_cell * p2 * v2

            # Evaluate 4-spawn branch when we have budget headroom
            if not budget.over_budget():
                board[r][c] = 4
                v4 = self._decision_value(board, depth, budget)
                expected += weight_per_cell * p4 * v4
            else:
                expected += weight_per_cell * p4 * v2
            board[r][c] = 0

        budget.cache[ckey] = expected
        return expected
