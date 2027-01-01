from __future__ import annotations

import pytest

from app.agents.mcts.othello_agents import (
    AlphaBetaOthelloAgent,
    GreedyOthelloAgent,
    HeuristicOthelloAgent,
    MCTSOthelloAgent,
    RandomOthelloAgent,
    parse_move_key,
)
from app.games.othello.engine import SIZE, InvalidOthelloMoveError, OthelloState


def test_othello_opening_position_and_legal_moves():
    st = OthelloState()
    assert st.disc_counts() == (2, 2)
    assert st.current_player == 1
    assert set(st.legal_moves()) == {(2, 3), (3, 2), (4, 5), (5, 4)}


def test_othello_capture_and_invalid_move():
    st = OthelloState()
    res = st.apply_move(2, 3)
    assert res.flipped == ((3, 3),)
    assert st.disc_counts() == (4, 1)
    assert st.current_player == 2

    with pytest.raises(InvalidOthelloMoveError):
        st.apply_move(0, 0)
    with pytest.raises(InvalidOthelloMoveError):
        st.apply_move(-1, 3)


def test_othello_multi_direction_capture():
    board = [[0 for _ in range(SIZE)] for _ in range(SIZE)]
    # P1 surrounds P2 horizontally AND vertically AND diagonally from (3,3)
    board[3][4] = 2
    board[3][5] = 1
    board[4][3] = 2
    board[5][3] = 1
    board[4][4] = 2
    board[5][5] = 1
    st = OthelloState.from_board(board, current_player=1)
    flips = set(st.get_flips(3, 3, 1))
    assert flips == {(3, 4), (4, 3), (4, 4)}


def test_othello_forced_pass_and_both_pass_terminal():
    board = [[1 for _ in range(SIZE)] for _ in range(SIZE)]
    board[7][7] = 0
    board[7][6] = 2
    board[7][5] = 1
    # Ensure P2 has no move after P1 fills (7,7), ending the game cleanly
    st = OthelloState.from_board(board, current_player=1)
    assert st.legal_moves(1) == [(7, 7)]
    res = st.apply_move(7, 7)
    assert st.is_terminal
    assert res.status == "player_1_win"
    with pytest.raises(InvalidOthelloMoveError, match="finished"):
        st.apply_move(7, 7)

    # Forced pass: P1 plays (0, 2) turning (0, 1) to P1; P2 has NO remaining discs anywhere EXCEPT...
    # Better deterministic layout: row 0 = [1, 2, 0, 0...], row 1 = [1, 1, 1, 1...], P2 only at (0, 1) -> after (0,2), P2 has 0 discs so game ends;
    # For a TRUE forced pass (P2 still has a disc but zero legal moves, P1 still has a legal move):
    # (0,0)=1, (0,1)=2, (0,2)=0, (0,3)=2, (0,4)=1 -> P1 plays (0,2), flips (0,1) and (0,3); wait keep a P2 disc trapped in col 7:
    # Let row 0: [1, 2, 0, 0, 0, 0, 0, 1], row 1: [0, 0, 0, 0, 0, 0, 1, 1], row 2: [0, 0, 0, 0, 0, 0, 2, 1] -> wait easier:
    pass_board = [[1 for _ in range(SIZE)] for _ in range(SIZE)]
    pass_board[0][0] = 2  # trapped corner disc of P2
    pass_board[7][1] = 2
    pass_board[7][2] = 0  # P1 plays (7,2), flipping (7,1)
    pass_board[5][1] = 2
    pass_board[5][2] = 0  # Only remaining empty cell: legal for P1, ILLEGAL for P2 -> forced pass!
    ps = OthelloState.from_board(pass_board, current_player=1)
    assert (7, 2) in ps.legal_moves(1)
    res_pass = ps.apply_move(7, 2)
    assert 2 in res_pass.passed_players
    assert ps.current_player == 1
    assert not ps.is_terminal


def test_othello_draw_detection():
    board = [[1 if r < 4 else 2 for _ in range(SIZE)] for r in range(SIZE)]
    st = OthelloState.from_board(board, current_player=1)
    assert st.status == "draw"
    assert st.disc_counts() == (32, 32)


def test_othello_agents_and_mcts_reproducibility():
    st = OthelloState()
    for agent in (RandomOthelloAgent(), GreedyOthelloAgent(), HeuristicOthelloAgent(), AlphaBetaOthelloAgent(2)):
        dec = agent.choose_move(st, seed=42, depth=2)
        r, c = parse_move_key(str(dec.selected_action))
        assert (r, c) in st.legal_moves()

    mcts = MCTSOthelloAgent()
    d1 = mcts.choose_move(st, seed=99, simulations=40, time_limit_ms=3000)
    d2 = mcts.choose_move(st, seed=99, simulations=40, time_limit_ms=3000)
    assert d1.selected_action == d2.selected_action
    assert d1.diagnostics["simulations_completed"] == 40
    assert len(d1.diagnostics["root_action_stats"]) == len(st.legal_moves())
    assert sum(x["visits"] for x in d1.diagnostics["root_action_stats"]) == 40
