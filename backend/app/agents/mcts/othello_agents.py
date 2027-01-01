from __future__ import annotations

import math
import random
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from app.agents.base import AgentDecision, EvaluatedMove, TreeNode
from app.games.othello.engine import SIZE, OthelloState, Player, coord_label, opponent_of

# Classic positional weights for 8x8 Othello (corners high, X/C-squares penalized)
POSITION_WEIGHTS: tuple[tuple[int, ...], ...] = (
    (120, -20, 20,  5,  5, 20, -20, 120),
    (-20, -40, -5, -5, -5, -5, -40, -20),
    ( 20,  -5, 15,  3,  3, 15,  -5,  20),
    (  5,  -5,  3,  3,  3,  3,  -5,   5),
    (  5,  -5,  3,  3,  3,  3,  -5,   5),
    ( 20,  -5, 15,  3,  3, 15,  -5,  20),
    (-20, -40, -5, -5, -5, -5, -40, -20),
    (120, -20, 20,  5,  5, 20, -20, 120),
)

_NEIGHBORS = ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1))
MAX_TREE_NODES = 56


def evaluate_othello(state: OthelloState, player: Player) -> float:
    """Strategic evaluation from `player` perspective using corners, mobility, weights, and frontier."""
    opp = opponent_of(player)
    p_discs, o_discs = state.disc_counts()
    if player == 2:
        p_discs, o_discs = o_discs, p_discs

    if state.is_terminal:
        if p_discs > o_discs:
            return 10_000.0 + (p_discs - o_discs)
        if p_discs < o_discs:
            return -10_000.0 + (p_discs - o_discs)
        return 0.0

    board = state.board
    total_discs = p_discs + o_discs
    pos_score = 0.0
    p_frontier = 0
    o_frontier = 0

    for r in range(SIZE):
        for c in range(SIZE):
            cell = board[r][c]
            if cell == 0:
                continue
            w = POSITION_WEIGHTS[r][c]
            if cell == player:
                pos_score += w
            else:
                pos_score -= w

            # Frontier check: adjacent to at least one empty square
            is_frontier = False
            for dr, dc in _NEIGHBORS:
                nr, nc = r + dr, c + dc
                if 0 <= nr < SIZE and 0 <= nc < SIZE and board[nr][nc] == 0:
                    is_frontier = True
                    break
            if is_frontier:
                if cell == player:
                    p_frontier += 1
                else:
                    o_frontier += 1

    # Dynamic corner occupancy bonus + neutralize X-square penalty once corner taken
    corners = ((0, 0), (0, 7), (7, 0), (7, 7))
    corner_score = 0.0
    for cr, cc in corners:
        if board[cr][cc] == player:
            corner_score += 90.0
        elif board[cr][cc] == opp:
            corner_score -= 90.0

    # Mobility difference (normalized)
    p_mob = len(state.legal_moves(player))
    o_mob = len(state.legal_moves(opp))
    mob_score = 0.0
    if p_mob + o_mob > 0:
        mob_score = 100.0 * (p_mob - o_mob) / (p_mob + o_mob)

    # Frontier difference (fewer frontier discs is better)
    frontier_score = 0.0
    if p_frontier + o_frontier > 0:
        frontier_score = 60.0 * (o_frontier - p_frontier) / (p_frontier + o_frontier)

    # Disc parity matters mostly in the endgame
    disc_weight = 0.15 if total_discs < 44 else (1.4 if total_discs < 56 else 4.0)
    parity_score = disc_weight * (p_discs - o_discs)

    return pos_score * 0.45 + corner_score + mob_score * 0.85 + frontier_score * 0.45 + parity_score


def move_key(move: tuple[int, int]) -> str:
    return f"{move[0]},{move[1]}"


def parse_move_key(key: str) -> tuple[int, int]:
    r, c = key.split(",")
    return int(r), int(c)


class OthelloAgent(ABC):
    agent_id: str
    algorithm: str
    version: str = "1.0.0"

    @abstractmethod
    def choose_move(
        self,
        state: OthelloState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        simulations: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision: ...


class RandomOthelloAgent(OthelloAgent):
    agent_id = "oth_random"
    algorithm = "seeded_random"

    def choose_move(
        self,
        state: OthelloState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        simulations: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal Othello moves available.")
        eff_seed = seed if seed is not None else 42
        rng = random.Random(eff_seed + state.move_count * 7919)
        chosen = rng.choice(legal)
        dt = (time.perf_counter() - t0) * 1000.0
        evals = [
            EvaluatedMove(
                action=move_key(m),
                score=0.0,
                selected=(m == chosen),
                nodes=1 if m == chosen else 0,
                note=f"{coord_label(*m)} · +{len(state.get_flips(*m))} flips",
            )
            for m in legal
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=move_key(chosen),
            legal_actions=[move_key(m) for m in legal],
            decision_time_ms=dt,
            search_depth=0,
            nodes_expanded=1,
            heuristic_score=0.0,
            evaluated_moves=evals,
            summary=f"Selected {coord_label(*chosen)} uniformly at random (seed {eff_seed}).",
            configuration={"seed": eff_seed},
            diagnostics={"flipped_discs": len(state.get_flips(*chosen))},
        )


class GreedyOthelloAgent(OthelloAgent):
    agent_id = "oth_greedy"
    algorithm = "greedy_flips"

    def choose_move(
        self,
        state: OthelloState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        simulations: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal Othello moves available.")
        rng = random.Random(seed if seed is not None else 42)
        scored = [(m, len(state.get_flips(*m))) for m in legal]
        best_flips = max(f for _, f in scored)
        best_moves = [m for m, f in scored if f == best_flips]
        chosen = rng.choice(best_moves)
        dt = (time.perf_counter() - t0) * 1000.0
        evals = [
            EvaluatedMove(
                action=move_key(m),
                score=float(flips),
                selected=(m == chosen),
                nodes=1,
                note=f"{coord_label(*m)} · flips {flips}",
            )
            for m, flips in sorted(scored, key=lambda x: -x[1])
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=move_key(chosen),
            legal_actions=[move_key(m) for m in legal],
            decision_time_ms=dt,
            search_depth=1,
            nodes_expanded=len(legal),
            heuristic_score=float(best_flips),
            evaluated_moves=evals,
            summary=(
                f"Played {coord_label(*chosen)} to maximize immediate captures ({best_flips} discs). "
                "Limitation: greedy play often surrenders corners and mobility."
            ),
            configuration={"criterion": "max_immediate_flips"},
            diagnostics={"flipped_discs": best_flips},
        )


class HeuristicOthelloAgent(OthelloAgent):
    agent_id = "oth_heuristic"
    algorithm = "strategic_heuristic"

    def choose_move(
        self,
        state: OthelloState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        simulations: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal Othello moves available.")
        player = state.current_player
        rng = random.Random(seed if seed is not None else 42)
        scored: list[tuple[tuple[int, int], float, int]] = []
        for m in legal:
            flips = len(state.get_flips(*m))
            nxt = state.clone()
            nxt.apply_move(*m)
            val = evaluate_othello(nxt, player)
            scored.append((m, val, flips))
        best_val = max(s[1] for s in scored)
        best_moves = [s[0] for s in scored if s[1] == best_val]
        chosen = rng.choice(best_moves)
        chosen_flips = next(s[2] for s in scored if s[0] == chosen)
        dt = (time.perf_counter() - t0) * 1000.0
        evals = [
            EvaluatedMove(
                action=move_key(m),
                score=val,
                selected=(m == chosen),
                nodes=1,
                note=f"{coord_label(*m)} · +{flips} flips",
            )
            for m, val, flips in sorted(scored, key=lambda x: -x[1])
        ]
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=move_key(chosen),
            legal_actions=[move_key(m) for m in legal],
            decision_time_ms=dt,
            search_depth=1,
            nodes_expanded=len(legal),
            heuristic_score=best_val,
            evaluated_moves=evals,
            summary=(
                f"Played {coord_label(*chosen)} (score {best_val:.1f}, +{chosen_flips} flips) using corners, "
                "mobility, positional weights, and frontier penalty."
            ),
            configuration={"features": ["corners", "positional_weights", "mobility", "frontier", "parity"]},
            diagnostics={"flipped_discs": chosen_flips},
        )


class _ABBudget:
    def __init__(self, time_limit_ms: int, include_tree: bool) -> None:
        self.deadline = time.perf_counter() + max(0.05, time_limit_ms / 1000.0)
        self.nodes_expanded = 0
        self.nodes_pruned = 0
        self.timed_out = False
        self.include_tree = include_tree
        self.tree_nodes = 0
        self._seq = 0

    def check_timeout(self) -> bool:
        if self.nodes_expanded % 64 == 0 and time.perf_counter() >= self.deadline:
            self.timed_out = True
        return self.timed_out

    def next_id(self) -> str:
        self._seq += 1
        return f"oth-ab-{self._seq}"

    def can_add_node(self) -> bool:
        return self.include_tree and self.tree_nodes < MAX_TREE_NODES


class AlphaBetaOthelloAgent(OthelloAgent):
    agent_id = "oth_alphabeta"
    algorithm = "alpha_beta"

    def __init__(self, default_depth: int = 3) -> None:
        self.default_depth = default_depth

    def choose_move(
        self,
        state: OthelloState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        simulations: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        target_depth = max(1, min(4, depth if depth is not None else self.default_depth))
        root_player = state.current_player
        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal Othello moves available.")

        # Order moves by positional weight descending for stronger alpha-beta cutoffs
        ordered = sorted(legal, key=lambda m: -POSITION_WEIGHTS[m[0]][m[1]])
        budget = _ABBudget(time_limit_ms, include_tree)
        evals: list[EvaluatedMove] = []
        root_children: list[TreeNode] = []

        alpha = -math.inf
        beta = math.inf
        best_score = -math.inf
        best_move = ordered[0]

        for m in ordered:
            before = budget.nodes_expanded
            nxt = state.clone()
            nxt.apply_move(*m)
            node: TreeNode | None = None
            if budget.can_add_node():
                budget.tree_nodes += 1
                node = TreeNode(
                    id=budget.next_id(),
                    depth=1,
                    action=move_key(m),
                    score=None,
                    player=root_player,
                    label=f"{coord_label(*m)} (+{len(state.get_flips(*m))})",
                )
            score = self._search(nxt, target_depth - 1, alpha, beta, root_player, budget, node, 2)
            if node is not None:
                node.score = score
                root_children.append(node)

            evals.append(
                EvaluatedMove(
                    action=move_key(m),
                    score=score,
                    nodes=budget.nodes_expanded - before,
                    note=f"{coord_label(*m)} · +{len(state.get_flips(*m))} flips",
                )
            )
            if score > best_score:
                best_score = score
                best_move = m
            alpha = max(alpha, best_score)
            if budget.timed_out:
                break

        best_k = move_key(best_move)
        for ev in evals:
            ev.selected = ev.action == best_k
        for ch in root_children:
            ch.selected = ch.action == best_k

        tree = (
            TreeNode(
                id="root",
                depth=0,
                action=None,
                score=best_score,
                selected=True,
                player=root_player,
                label=f"Alpha-Beta (depth {target_depth})",
                children=root_children,
            )
            if include_tree
            else None
        )

        dt = (time.perf_counter() - t0) * 1000.0
        flips = len(state.get_flips(*best_move))
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=best_k,
            legal_actions=[move_key(m) for m in legal],
            decision_time_ms=dt,
            search_depth=target_depth,
            nodes_expanded=budget.nodes_expanded,
            nodes_pruned=budget.nodes_pruned,
            heuristic_score=best_score,
            evaluated_moves=sorted(evals, key=lambda e: -e.score),
            decision_tree=tree,
            timed_out=budget.timed_out,
            summary=(
                f"Played {coord_label(*best_move)} (score {best_score:.1f}, +{flips} flips). "
                f"Expanded {budget.nodes_expanded} nodes, pruned {budget.nodes_pruned} branches at depth {target_depth}."
            ),
            configuration={"depth": target_depth, "move_ordering": "positional_weights", "time_limit_ms": time_limit_ms},
            diagnostics={"flipped_discs": flips},
        )

    def _search(
        self,
        state: OthelloState,
        remaining: int,
        alpha: float,
        beta: float,
        root_player: Player,
        budget: _ABBudget,
        parent: TreeNode | None,
        tree_depth: int,
    ) -> float:
        budget.nodes_expanded += 1
        if state.is_terminal or remaining == 0 or budget.check_timeout():
            return evaluate_othello(state, root_player)

        maximizing = state.current_player == root_player
        legal = state.legal_moves()
        ordered = sorted(legal, key=lambda m: -POSITION_WEIGHTS[m[0]][m[1]])

        if maximizing:
            value = -math.inf
            for idx, m in enumerate(ordered):
                nxt = state.clone()
                nxt.apply_move(*m)
                child: TreeNode | None = None
                if parent is not None and tree_depth <= 2 and budget.can_add_node():
                    budget.tree_nodes += 1
                    child = TreeNode(
                        id=budget.next_id(),
                        depth=tree_depth,
                        action=move_key(m),
                        score=None,
                        player=state.current_player,
                        label=coord_label(*m),
                    )
                    parent.children.append(child)
                val = self._search(nxt, remaining - 1, alpha, beta, root_player, budget, child, tree_depth + 1)
                if child is not None:
                    child.score = val
                value = max(value, val)
                alpha = max(alpha, value)
                if beta <= alpha:
                    budget.nodes_pruned += len(ordered) - idx - 1
                    break
                if budget.timed_out:
                    break
            return value

        value = math.inf
        for idx, m in enumerate(ordered):
            nxt = state.clone()
            nxt.apply_move(*m)
            child = None
            if parent is not None and tree_depth <= 2 and budget.can_add_node():
                budget.tree_nodes += 1
                child = TreeNode(
                    id=budget.next_id(),
                    depth=tree_depth,
                    action=move_key(m),
                    score=None,
                    player=state.current_player,
                    label=coord_label(*m),
                )
                parent.children.append(child)
            val = self._search(nxt, remaining - 1, alpha, beta, root_player, budget, child, tree_depth + 1)
            if child is not None:
                child.score = val
            value = min(value, val)
            beta = min(beta, value)
            if beta <= alpha:
                budget.nodes_pruned += len(ordered) - idx - 1
                break
            if budget.timed_out:
                break
        return value


@dataclass
class _MCTSNode:
    state: OthelloState
    acting_player: Player  # Player whose turn it is AT this node
    move: tuple[int, int] | None = None
    parent: _MCTSNode | None = None
    children: list[_MCTSNode] = field(default_factory=list)
    untried_moves: list[tuple[int, int]] = field(default_factory=list)
    visits: int = 0
    total_value_for_parent: float = 0.0  # Value from parent.acting_player perspective (+1 win, 0 draw, -1 loss)

    def uct_score(self, exploration_c: float) -> float:
        if self.visits == 0:
            return math.inf
        parent_visits = max(1, self.parent.visits if self.parent else 1)
        exploit = self.total_value_for_parent / self.visits
        explore = exploration_c * math.sqrt(math.log(parent_visits) / self.visits)
        return exploit + explore


class MCTSOthelloAgent(OthelloAgent):
    """Genuine Monte Carlo Tree Search (Selection/UCT, Expansion, Simulation, Backpropagation).

    Uses seeded uniform random rollouts (NOT trained RL) and enforces strict iteration
    and wall-clock budgets. Root action values are empirical rollout means in [-1, 1],
    explicitly labeled as estimators rather than guaranteed win probabilities.
    """

    agent_id = "oth_mcts"
    algorithm = "mcts_uct"

    def __init__(self, default_simulations: int = 160, exploration_c: float = 1.414) -> None:
        self.default_simulations = default_simulations
        self.exploration_c = exploration_c

    def choose_move(
        self,
        state: OthelloState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        simulations: int | None = None,
        time_limit_ms: int = 2000,
        include_tree: bool = True,
    ) -> AgentDecision:
        t0 = time.perf_counter()
        deadline = t0 + max(0.1, min(6.0, time_limit_ms / 1000.0))
        sim_limit = max(20, min(600, simulations if simulations is not None else self.default_simulations))
        eff_seed = seed if seed is not None else 42
        rng = random.Random(eff_seed + state.move_count * 1009)

        legal = state.legal_moves()
        if not legal:
            raise ValueError("No legal Othello moves available.")

        root = _MCTSNode(
            state=state.clone(),
            acting_player=state.current_player,
            untried_moves=list(legal),
        )
        rng.shuffle(root.untried_moves)

        sims_done = 0
        nodes_expanded = 1
        timed_out = False

        while sims_done < sim_limit:
            if sims_done > 0 and sims_done % 16 == 0 and time.perf_counter() >= deadline:
                timed_out = True
                break

            node = root
            # 1. SELECTION (follow UCT while fully expanded & non-terminal)
            while not node.untried_moves and node.children and not node.state.is_terminal:
                node = max(node.children, key=lambda c: c.uct_score(self.exploration_c))

            # 2. EXPANSION
            if node.untried_moves and not node.state.is_terminal:
                mv = node.untried_moves.pop()
                nxt = node.state.clone()
                nxt.apply_move(*mv)
                child = _MCTSNode(
                    state=nxt,
                    acting_player=nxt.current_player,
                    move=mv,
                    parent=node,
                    untried_moves=list(nxt.legal_moves()),
                )
                rng.shuffle(child.untried_moves)
                node.children.append(child)
                node = child
                nodes_expanded += 1

            # 3. SIMULATION (seeded random rollout to terminal state)
            rollout_state = node.state.clone()
            rollout_steps = 0
            while not rollout_state.is_terminal and rollout_steps < 64:
                rlegal = rollout_state.legal_moves()
                if not rlegal:
                    break
                rm = rng.choice(rlegal)
                rollout_state.apply_move(*rm)
                rollout_steps += 1

            winner = rollout_state.winner()

            # 4. BACKPROPAGATION (strictly aligned with each edge's parent acting player)
            cur: _MCTSNode | None = node
            while cur is not None:
                cur.visits += 1
                if cur.parent is not None:
                    p_act = cur.parent.acting_player
                    if winner is None:
                        reward = 0.0
                    elif winner == p_act:
                        reward = 1.0
                    else:
                        reward = -1.0
                    cur.total_value_for_parent += reward
                cur = cur.parent

            sims_done += 1

        # Select move with highest visit count (robust child rule)
        best_child = max(
            root.children,
            key=lambda c: (c.visits, c.total_value_for_parent / max(1, c.visits)),
        )
        chosen = best_child.move or legal[0]
        chosen_key = move_key(chosen)
        est_value = best_child.total_value_for_parent / max(1, best_child.visits)

        evals: list[EvaluatedMove] = []
        root_stats: list[dict] = []
        tree_children: list[TreeNode] = []

        for ch in sorted(root.children, key=lambda c: (-c.visits, -c.total_value_for_parent)):
            assert ch.move is not None
            mean_v = ch.total_value_for_parent / max(1, ch.visits)
            k = move_key(ch.move)
            lbl = coord_label(*ch.move)
            flips = len(state.get_flips(*ch.move))
            is_sel = ch.move == chosen
            evals.append(
                EvaluatedMove(
                    action=k,
                    score=mean_v,
                    selected=is_sel,
                    nodes=ch.visits,
                    note=f"{lbl} · {ch.visits} visits · +{flips} flips",
                )
            )
            root_stats.append(
                {
                    "action": k,
                    "label": lbl,
                    "visits": ch.visits,
                    "mean_value": round(mean_v, 4),
                    "win_estimate_pct": round(((mean_v + 1.0) / 2.0) * 100.0, 1),
                    "flips": flips,
                    "selected": is_sel,
                }
            )
            if include_tree and len(tree_children) < 16:
                tree_children.append(
                    TreeNode(
                        id=f"mcts-{k}",
                        depth=1,
                        action=k,
                        score=mean_v,
                        selected=is_sel,
                        player=state.current_player,
                        label=f"{lbl} ({ch.visits} visits)",
                    )
                )

        tree = (
            TreeNode(
                id="mcts-root",
                depth=0,
                action=None,
                score=est_value,
                selected=True,
                player=state.current_player,
                label=f"MCTS Root ({sims_done} rollouts, c={self.exploration_c:.2f})",
                children=tree_children,
            )
            if include_tree
            else None
        )

        dt = (time.perf_counter() - t0) * 1000.0
        return AgentDecision(
            agent_id=self.agent_id,
            algorithm=self.algorithm,
            selected_action=chosen_key,
            legal_actions=[move_key(m) for m in legal],
            decision_time_ms=dt,
            search_depth=None,
            nodes_expanded=nodes_expanded,
            nodes_pruned=0,
            heuristic_score=est_value,
            evaluated_moves=evals,
            decision_tree=tree,
            timed_out=timed_out,
            summary=(
                f"Played {coord_label(*chosen)} with {best_child.visits}/{sims_done} visits "
                f"(mean rollout value {est_value:+.2f} on [-1, +1] scale; random rollout estimator, not trained RL)."
            ),
            configuration={
                "simulations_requested": sim_limit,
                "exploration_c": self.exploration_c,
                "selection_rule": "UCT",
                "rollout_policy": "uniform_random",
                "time_limit_ms": time_limit_ms,
                "seed": eff_seed,
            },
            diagnostics={
                "simulations_completed": sims_done,
                "flipped_discs": len(state.get_flips(*chosen)),
                "root_action_stats": root_stats,
                "estimator_note": "Mean rollout value in [-1, +1] from uniform random simulations; not a calibrated win probability.",
            },
        )
