from __future__ import annotations

import pytest

from app.games.connect_four.engine import COLS, ROWS, ConnectFourState, InvalidMoveError


def test_initial_board_and_legal_moves():
    s = ConnectFourState()
    assert len(s.board) == ROWS
    assert len(s.board[0]) == COLS
    assert s.legal_moves() == [0, 1, 2, 3, 4, 5, 6]
    assert s.current_player == 1
    assert s.status == "in_progress"


def test_gravity_and_full_column():
    s = ConnectFourState()
    for i in range(ROWS):
        res = s.apply_move(3)
        assert res.row == ROWS - 1 - i
        assert res.col == 3
    assert 3 not in s.legal_moves()
    with pytest.raises(InvalidMoveError, match="full"):
        s.apply_move(3)


def test_invalid_column_rejected():
    s = ConnectFourState()
    with pytest.raises(InvalidMoveError):
        s.apply_move(-1)
    with pytest.raises(InvalidMoveError):
        s.apply_move(7)
    with pytest.raises(InvalidMoveError):
        s.apply_move(True)  # type: ignore[arg-type]


def test_horizontal_win_and_finished_game_protection():
    s = ConnectFourState.from_moves([0, 0, 1, 1, 2, 2, 3])
    assert s.status == "player_1_win"
    assert len(s.winning_cells) == 4
    assert s.legal_moves() == []
    with pytest.raises(InvalidMoveError, match="finished"):
        s.apply_move(4)


def test_vertical_win():
    s = ConnectFourState.from_moves([2, 3, 2, 3, 2, 3, 2])
    assert s.status == "player_1_win"
    assert {(r, c) for r, c in s.winning_cells} == {(5, 2), (4, 2), (3, 2), (2, 2)}


def test_diagonal_wins():
    # Ascending diagonal (/) for player 1
    s1 = ConnectFourState.from_moves([0, 1, 1, 2, 3, 2, 2, 3, 3, 5, 3])
    assert s1.status == "player_1_win"
    assert len(s1.winning_cells) == 4

    # Descending diagonal (\) for player 1
    board = [[0 for _ in range(COLS)] for _ in range(ROWS)]
    for i in range(4):
        board[2 + i][1 + i] = 2
    s2 = ConnectFourState.from_board(board, current_player=1)
    assert s2.status == "player_2_win"
    assert len(s2.winning_cells) == 4


def test_draw_detection():
    # Known draw pattern without 4-in-a-row
    pattern = [
        [1, 1, 2, 1, 1, 2, 1],
        [2, 2, 1, 2, 2, 1, 2],
        [1, 1, 2, 1, 1, 2, 1],
        [2, 2, 1, 2, 2, 1, 2],
        [1, 1, 2, 1, 1, 2, 1],
        [2, 2, 1, 2, 2, 1, 2],
    ]
    s = ConnectFourState.from_board(pattern, current_player=1)
    assert s.status == "draw"
    assert s.legal_moves() == []


def test_undo_restores_state():
    s = ConnectFourState.from_moves([3, 3, 2])
    assert s.move_count == 3
    assert s.current_player == 2
    s.undo_last_move()
    assert s.move_count == 2
    assert s.current_player == 1
    assert s.board[5][2] == 0
