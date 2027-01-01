from __future__ import annotations

import pytest

from app.agents.connect_four_agents import (
    AlphaBetaConnectFourAgent,
    HeuristicConnectFourAgent,
    MinimaxConnectFourAgent,
    RandomConnectFourAgent,
)
from app.agents.llm_agent import OptionalLLMConnectFourAgent
from app.games.connect_four.engine import ConnectFourState


def test_seeded_random_is_reproducible():
    s = ConnectFourState.from_moves([3, 2])
    a = RandomConnectFourAgent()
    d1 = a.choose_move(s, seed=123)
    d2 = a.choose_move(s, seed=123)
    assert d1.selected_action == d2.selected_action
    assert d1.selected_action in s.legal_moves()


def test_agents_take_immediate_winning_move():
    # Player 1 has 3 in a row horizontally on bottom row (0, 1, 2)
    s = ConnectFourState.from_moves([0, 6, 1, 6, 2, 5])
    assert s.current_player == 1
    for agent in (HeuristicConnectFourAgent(), MinimaxConnectFourAgent(2), AlphaBetaConnectFourAgent(2)):
        dec = agent.choose_move(s, seed=42, depth=2)
        assert dec.selected_action == 3, f"{agent.agent_id} missed winning move"


def test_agents_block_immediate_opponent_threat():
    # Player 1 threatens column 3 vertically on col 0? No, let's build horizontal threat for P1
    s = ConnectFourState.from_moves([0, 6, 1, 6, 2])
    assert s.current_player == 2
    for agent in (HeuristicConnectFourAgent(), MinimaxConnectFourAgent(2), AlphaBetaConnectFourAgent(3)):
        dec = agent.choose_move(s, seed=42)
        assert dec.selected_action == 3, f"{agent.agent_id} failed to block immediate threat"


def test_alphabeta_matches_minimax_score_and_prunes_nodes():
    s = ConnectFourState.from_moves([3, 3, 2, 4, 3])
    mm = MinimaxConnectFourAgent().choose_move(s, depth=3, time_limit_ms=5000)
    ab = AlphaBetaConnectFourAgent().choose_move(s, depth=3, time_limit_ms=5000)
    assert ab.heuristic_score == mm.heuristic_score
    assert ab.nodes_expanded < mm.nodes_expanded
    assert ab.nodes_pruned > 0
    assert mm.nodes_pruned == 0
    assert ab.decision_tree is not None
    assert mm.decision_tree is not None


def test_search_time_limit_flag():
    s = ConnectFourState()
    ab = AlphaBetaConnectFourAgent()
    dec = ab.choose_move(s, depth=6, time_limit_ms=50, include_tree=False)
    assert dec.selected_action in s.legal_moves()
    assert isinstance(dec.timed_out, bool)


def test_llm_agent_disabled_without_api_key():
    llm = OptionalLLMConnectFourAgent(provider="disabled")
    assert not llm.is_available
    with pytest.raises(RuntimeError, match="disabled"):
        llm.choose_move(ConnectFourState())
