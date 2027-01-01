from __future__ import annotations

import math
import random
import time
from abc import ABC, abstractmethod

from app.agents.base import AgentDecision, EvaluatedMove, TreeNode
from app.games.connect_four.engine import (
    COLS,
    ROWS,
    WIN_LENGTH,
    ConnectFourState,
    ordered_columns,
)

WIN_SCORE = 100_000.0
MAX_TREE_NODES = 60


def score_window(window: list[int], player: int) -> float:
    opponent = 2 if player == 1 else 1
    p_count = window.count(player)
    o_count = window.count(opponent)
    e_count = window.count(0)

    if p_count == 4:
        return 1000.0
    if p_count == 3 and e_count == 1:
        return 25.0
    if p_count == 2 and e_count == 2:
        return 6.0
    if o_count == 3 and e_count == 1:
        return -45.0
    if o_count == 2 and e_count == 2:
        return -8.0
    return 0.0


def evaluate_board(state: ConnectFourState, player: int) -> float:
    """Deterministic static board evaluation for player (1 or 2)."""
    if state.status == "player_1_win":
        return WIN_SCORE if player == 1 else -WIN_SCORE
    if state.status == "player_2_win":
        return WIN_SCORE if player == 2 else -WIN_SCORE
    if state.status == "draw":
        return 0.0

    board = state.board
    score = 0.0

    # Center column preference
    center_col = COLS // 2
    center_count = sum(1 for r in range(ROWS) if board[r][center_col] == player)
    opp = 2 if player == 1 else 1
    opp_center_count = sum(1 for r in range(ROWS) if board[r][center_col] == opp)
    score += (center_count - opp_center_count) * 4.5

    # Horizontal
    for r in range(ROWS):
        for c in range(COLS - WIN_LENGTH + 1):
            score += score_window(board[r][c : c + WIN_LENGTH], player)

    # Vertical
    for c in range(COLS):
        col_vals = [board[r][c] for r in range(ROWS)]
        for r in range(ROWS - WIN_LENGTH + 1):
            score += score_window(col_vals[r : r + WIN_LENGTH], player)

    # Positive diagonal (\)
    for r in range(ROWS - WIN_LENGTH + 1):
        for c in range(COLS - WIN_LENGTH + 1):
            window = [board[r + i][c + i] for i in range(WIN_LENGTH)]
            score += score_window(window, player)

    # Negative diagonal (/)
    for r in range(WIN_LENGTH - 1, ROWS):
        for c in range(COLS - WIN_LENGTH + 1):
            window = [board[r - i][c + i] for i in range(WIN_LENGTH)]
            score += score_window(window, player)

    return score


class ConnectFourAgent(ABC):
    agent_id: str
    algorithm: str
    version: str = "1.0.0"

    @abstractmethod
    def choose_move(
        self,
        state: ConnectFourState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision: ...


class RandomConnectFourAgent(ConnectFourAgent):
    agent_id = "c4_random"
    algorithm = "seeded_random"

    def choose_move(
        self,
        state: ConnectFourState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal moves available.")
        effective_seed = seed if seed is not None else 42
        rng = random.Random(effective_seed + state.move_count * 997)
        chosen = rng.choice(legal)
        dt = (time.perf_counter() - t0) * 1000.0

        evals = [
            EvaluatedMove(
                action=c,
                score=0.0,
                selected=(c == chosen),
                nodes=1 if c == chosen else 0,
                note="Uniform random selection",
            )
            for c in legal
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=chosen,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=0,
            nodes_expanded=1,
            nodes_pruned=0,
            heuristic_score=0.0,
            evaluated_moves=evals,
            decision_tree=None,
            summary=f"Selected legal column {chosen + 1} uniformly at random (seed {effective_seed}).",
            configuration={"seed": effective_seed},
        )


class HeuristicConnectFourAgent(ConnectFourAgent):
    agent_id = "c4_heuristic"
    algorithm = "one_ply_heuristic"

    def choose_move(
        self,
        state: ConnectFourState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal moves available.")

        player = state.current_player
        opp = 2 if player == 1 else 1
        ordered = ordered_columns(legal, center_first=True)
        rng = random.Random(seed if seed is not None else 42)
        evals: list[EvaluatedMove] = []
        best_score = -math.inf
        best_cols: list[int] = []
        nodes = 0

        for col in ordered:
            nxt = state.clone()
            res = nxt.apply_move(col)
            nodes += 1
            note = "Positional potential"
            if res.status == ("player_1_win" if player == 1 else "player_2_win"):
                sc = WIN_SCORE
                note = "Immediate winning move"
            else:
                # Check if opponent would win immediately if we DON'T play here
                sc = evaluate_board(nxt, player)
                opp_wins = False
                for oc in nxt.legal_moves():
                    check = nxt.clone()
                    ores = check.apply_move(oc)
                    if ores.status == ("player_1_win" if opp == 1 else "player_2_win"):
                        opp_wins = True
                        break
                if opp_wins:
                    sc -= 50_000.0
                    note = "Allows immediate opponent win"
                else:
                    # Check if this move directly blocks an opponent's immediate win
                    opp_probe = state.clone()
                    opp_probe.current_player = opp
                    opp_res = opp_probe.apply_move(col)
                    if opp_res.status == ("player_1_win" if opp == 1 else "player_2_win"):
                        sc += 5_000.0
                        note = "Blocks immediate opponent threat"
                    elif col == COLS // 2:
                        note = "Center column control"

            if sc > best_score:
                best_score = sc
                best_cols = [col]
            elif sc == best_score:
                best_cols.append(col)

            evals.append(EvaluatedMove(action=col, score=sc, nodes=1, note=note))

        chosen = best_cols[0] if len(best_cols) == 1 else rng.choice(best_cols)
        for ev in evals:
            ev.selected = ev.action == chosen

        evals_sorted = sorted(evals, key=lambda e: int(e.action))
        tree = None
        if include_tree:
            children = [
                TreeNode(
                    id=f"c4-h-{ev.action}",
                    depth=1,
                    action=ev.action,
                    score=ev.score,
                    selected=ev.selected,
                    player=player,
                    label=f"Col {int(ev.action) + 1}: {ev.note}",
                )
                for ev in evals
            ]
            tree = TreeNode(
                id="c4-h-root",
                depth=0,
                action=None,
                score=best_score,
                selected=True,
                player=player,
                label="Root (1-ply heuristic)",
                children=children,
            )

        dt = (time.perf_counter() - t0) * 1000.0
        selected_note = next((e.note for e in evals if e.selected), "Highest heuristic score")
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=chosen,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=1,
            nodes_expanded=nodes,
            nodes_pruned=0,
            heuristic_score=best_score,
            evaluated_moves=evals_sorted,
            decision_tree=tree,
            summary=f"Column {chosen + 1} scored {best_score:.1f} ({selected_note}).",
            configuration={"center_first": True, "depth": 1},
        )


class _SearchBudget:
    def __init__(self, time_limit_ms: int, include_tree: bool) -> None:
        self.deadline = time.perf_counter() + max(0.05, time_limit_ms / 1000.0)
        self.nodes_expanded = 0
        self.nodes_pruned = 0
        self.timed_out = False
        self.include_tree = include_tree
        self.tree_nodes_created = 0
        self._id_counter = 0

    def check_timeout(self) -> bool:
        if self.nodes_expanded % 128 == 0 and time.perf_counter() >= self.deadline:
            self.timed_out = True
        return self.timed_out

    def next_node_id(self) -> str:
        self._id_counter += 1
        return f"n{self._id_counter}"

    def can_add_tree_node(self) -> bool:
        return self.include_tree and self.tree_nodes_created < MAX_TREE_NODES


class MinimaxConnectFourAgent(ConnectFourAgent):
    agent_id = "c4_minimax"
    algorithm = "minimax"

    def __init__(self, default_depth: int = 3) -> None:
        self.default_depth = default_depth

    def choose_move(
        self,
        state: ConnectFourState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        target_depth = max(1, min(6, depth if depth is not None else self.default_depth))
        root_player = state.current_player
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal moves available.")

        ordered = ordered_columns(legal, center_first=True)
        budget = _SearchBudget(time_limit_ms, include_tree)
        evals: list[EvaluatedMove] = []
        root_children: list[TreeNode] = []

        best_score = -math.inf
        best_col = ordered[0]

        for col in ordered:
            before_nodes = budget.nodes_expanded
            nxt = state.clone()
            nxt.apply_move(col)
            child_tree: TreeNode | None = None
            if budget.can_add_tree_node():
                budget.tree_nodes_created += 1
                child_tree = TreeNode(
                    id=budget.next_node_id(),
                    depth=1,
                    action=col,
                    score=None,
                    player=root_player,
                    label=f"Col {col + 1}",
                )
            score = self._minimax(nxt, target_depth - 1, False, root_player, budget, child_tree, 2)
            # Prefer quicker wins / slower losses
            if score >= WIN_SCORE:
                score += target_depth
            elif score <= -WIN_SCORE:
                score -= target_depth

            if child_tree is not None:
                child_tree.score = score
                root_children.append(child_tree)

            delta_nodes = budget.nodes_expanded - before_nodes
            evals.append(EvaluatedMove(action=col, score=score, nodes=delta_nodes))
            if score > best_score:
                best_score = score
                best_col = col
            if budget.timed_out:
                break

        for ev in evals:
            ev.selected = ev.action == best_col
        for ch in root_children:
            ch.selected = ch.action == best_col

        tree = None
        if include_tree:
            tree = TreeNode(
                id="root",
                depth=0,
                action=None,
                score=best_score,
                selected=True,
                player=root_player,
                label=f"Minimax (depth {target_depth})",
                children=root_children,
            )

        dt = (time.perf_counter() - t0) * 1000.0
        note = "Timed out before completing full search; best completed move selected." if budget.timed_out else (
            f"Evaluated {budget.nodes_expanded} nodes at depth {target_depth} with no pruning."
        )
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=best_col,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=target_depth,
            nodes_expanded=budget.nodes_expanded,
            nodes_pruned=0,
            heuristic_score=best_score,
            evaluated_moves=sorted(evals, key=lambda e: int(e.action)),
            decision_tree=tree,
            timed_out=budget.timed_out,
            summary=f"Column {best_col + 1} (score {best_score:.1f}). {note}",
            configuration={"depth": target_depth, "move_ordering": "center_first", "time_limit_ms": time_limit_ms},
        )

    def _minimax(
        self,
        state: ConnectFourState,
        remaining: int,
        maximizing: bool,
        root_player: int,
        budget: _SearchBudget,
        parent_tree: TreeNode | None,
        tree_depth: int,
    ) -> float:
        budget.nodes_expanded += 1
        if state.is_terminal or remaining == 0 or budget.check_timeout():
            val = evaluate_board(state, root_player)
            if state.status == ("player_1_win" if root_player == 1 else "player_2_win"):
                val += remaining
            elif state.status == ("player_2_win" if root_player == 1 else "player_1_win"):
                val -= remaining
            return val

        ordered = ordered_columns(state.legal_moves(), center_first=True)
        best = -math.inf if maximizing else math.inf

        for col in ordered:
            nxt = state.clone()
            nxt.apply_move(col)
            child_node: TreeNode | None = None
            if parent_tree is not None and tree_depth <= 2 and budget.can_add_tree_node():
                budget.tree_nodes_created += 1
                child_node = TreeNode(
                    id=budget.next_node_id(),
                    depth=tree_depth,
                    action=col,
                    score=None,
                    player=state.current_player,
                    label=f"Col {col + 1}",
                )
                parent_tree.children.append(child_node)

            val = self._minimax(nxt, remaining - 1, not maximizing, root_player, budget, child_node, tree_depth + 1)
            if child_node is not None:
                child_node.score = val
            best = max(best, val) if maximizing else min(best, val)
            if budget.timed_out:
                break

        return best


class AlphaBetaConnectFourAgent(ConnectFourAgent):
    agent_id = "c4_alphabeta"
    algorithm = "alpha_beta"

    def __init__(self, default_depth: int = 4) -> None:
        self.default_depth = default_depth

    def choose_move(
        self,
        state: ConnectFourState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        target_depth = max(1, min(6, depth if depth is not None else self.default_depth))
        root_player = state.current_player
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal moves available.")

        ordered = ordered_columns(legal, center_first=True)
        budget = _SearchBudget(time_limit_ms, include_tree)
        evals: list[EvaluatedMove] = []
        root_children: list[TreeNode] = []

        alpha = -math.inf
        beta = math.inf
        best_score = -math.inf
        best_col = ordered[0]

        for col in ordered:
            before_nodes = budget.nodes_expanded
            nxt = state.clone()
            nxt.apply_move(col)
            child_tree: TreeNode | None = None
            if budget.can_add_tree_node():
                budget.tree_nodes_created += 1
                child_tree = TreeNode(
                    id=budget.next_node_id(),
                    depth=1,
                    action=col,
                    score=None,
                    player=root_player,
                    label=f"Col {col + 1}",
                )
            score = self._alphabeta(
                nxt, target_depth - 1, alpha, beta, False, root_player, budget, child_tree, 2
            )
            if score >= WIN_SCORE:
                score += target_depth
            elif score <= -WIN_SCORE:
                score -= target_depth

            if child_tree is not None:
                child_tree.score = score
                root_children.append(child_tree)

            delta_nodes = budget.nodes_expanded - before_nodes
            evals.append(EvaluatedMove(action=col, score=score, nodes=delta_nodes))
            if score > best_score:
                best_score = score
                best_col = col
            alpha = max(alpha, best_score)
            if budget.timed_out:
                break

        for ev in evals:
            ev.selected = ev.action == best_col
        for ch in root_children:
            ch.selected = ch.action == best_col

        tree = None
        if include_tree:
            tree = TreeNode(
                id="root",
                depth=0,
                action=None,
                score=best_score,
                selected=True,
                player=root_player,
                label=f"Alpha-Beta (depth {target_depth})",
                children=root_children,
            )

        dt = (time.perf_counter() - t0) * 1000.0
        note = "Timed out before completing full search; best completed move selected." if budget.timed_out else (
            f"Expanded {budget.nodes_expanded} nodes and pruned {budget.nodes_pruned} branches at depth {target_depth}."
        )
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=best_col,
            legal_actions=list(legal),
            decision_time_ms=dt,
            search_depth=target_depth,
            nodes_expanded=budget.nodes_expanded,
            nodes_pruned=budget.nodes_pruned,
            heuristic_score=best_score,
            evaluated_moves=sorted(evals, key=lambda e: int(e.action)),
            decision_tree=tree,
            timed_out=budget.timed_out,
            summary=f"Column {best_col + 1} (score {best_score:.1f}). {note}",
            configuration={
                "depth": target_depth,
                "move_ordering": "center_first",
                "time_limit_ms": time_limit_ms,
                "pruning": "alpha_beta",
            },
        )

    def _alphabeta(
        self,
        state: ConnectFourState,
        remaining: int,
        alpha: float,
        beta: float,
        maximizing: bool,
        root_player: int,
        budget: _SearchBudget,
        parent_tree: TreeNode | None,
        tree_depth: int,
    ) -> float:
        budget.nodes_expanded += 1
        if state.is_terminal or remaining == 0 or budget.check_timeout():
            val = evaluate_board(state, root_player)
            if state.status == ("player_1_win" if root_player == 1 else "player_2_win"):
                val += remaining
            elif state.status == ("player_2_win" if root_player == 1 else "player_1_win"):
                val -= remaining
            return val

        ordered = ordered_columns(state.legal_moves(), center_first=True)
        if maximizing:
            value = -math.inf
            for idx, col in enumerate(ordered):
                nxt = state.clone()
                nxt.apply_move(col)
                child_node: TreeNode | None = None
                if parent_tree is not None and tree_depth <= 2 and budget.can_add_tree_node():
                    budget.tree_nodes_created += 1
                    child_node = TreeNode(
                        id=budget.next_node_id(),
                        depth=tree_depth,
                        action=col,
                        score=None,
                        player=state.current_player,
                        label=f"Col {col + 1}",
                    )
                    parent_tree.children.append(child_node)

                val = self._alphabeta(
                    nxt, remaining - 1, alpha, beta, False, root_player, budget, child_node, tree_depth + 1
                )
                if child_node is not None:
                    child_node.score = val
                value = max(value, val)
                alpha = max(alpha, value)
                if beta <= alpha:
                    remaining_branches = len(ordered) - idx - 1
                    budget.nodes_pruned += remaining_branches
                    if parent_tree is not None and tree_depth <= 2:
                        for pcol in ordered[idx + 1 :]:
                            if budget.can_add_tree_node():
                                budget.tree_nodes_created += 1
                                parent_tree.children.append(
                                    TreeNode(
                                        id=budget.next_node_id(),
                                        depth=tree_depth,
                                        action=pcol,
                                        score=None,
                                        pruned=True,
                                        player=state.current_player,
                                        label=f"Col {pcol + 1} (pruned)",
                                    )
                                )
                    break
                if budget.timed_out:
                    break
            return value

        value = math.inf
        for idx, col in enumerate(ordered):
            nxt = state.clone()
            nxt.apply_move(col)
            child_node = None
            if parent_tree is not None and tree_depth <= 2 and budget.can_add_tree_node():
                budget.tree_nodes_created += 1
                child_node = TreeNode(
                    id=budget.next_node_id(),
                    depth=tree_depth,
                    action=col,
                    score=None,
                    player=state.current_player,
                    label=f"Col {col + 1}",
                )
                parent_tree.children.append(child_node)

            val = self._alphabeta(
                nxt, remaining - 1, alpha, beta, True, root_player, budget, child_node, tree_depth + 1
            )
            if child_node is not None:
                child_node.score = val
            value = min(value, val)
            beta = min(beta, value)
            if beta <= alpha:
                remaining_branches = len(ordered) - idx - 1
                budget.nodes_pruned += remaining_branches
                if parent_tree is not None and tree_depth <= 2:
                    for pcol in ordered[idx + 1 :]:
                        if budget.can_add_tree_node():
                            budget.tree_nodes_created += 1
                            parent_tree.children.append(
                                TreeNode(
                                    id=budget.next_node_id(),
                                    depth=tree_depth,
                                    action=pcol,
                                    score=None,
                                    pruned=True,
                                    player=state.current_player,
                                    label=f"Col {pcol + 1} (pruned)",
                                )
                            )
                break
            if budget.timed_out:
                break
        return value
