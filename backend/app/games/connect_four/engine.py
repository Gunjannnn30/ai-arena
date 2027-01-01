from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal

ROWS = 6
COLS = 7
WIN_LENGTH = 4

Player = Literal[1, 2]
GameStatus = Literal["in_progress", "player_1_win", "player_2_win", "draw"]


class InvalidMoveError(ValueError):
    """Raised when a move violates Connect Four rules."""


@dataclass(frozen=True)
class MoveResult:
    row: int
    col: int
    player: Player
    status: GameStatus
    winning_cells: tuple[tuple[int, int], ...]


@dataclass
class ConnectFourState:
    """Authoritative, graphics-independent Connect Four game state.

    Board indexing:
      row 0 is the TOP row, row 5 (ROWS - 1) is the BOTTOM row.
      col 0 is the leftmost column, col 6 (COLS - 1) is the rightmost column.
      cell value: 0 = empty, 1 = player 1, 2 = player 2.
    """

    board: list[list[int]] = field(default_factory=lambda: [[0 for _ in range(COLS)] for _ in range(ROWS)])
    current_player: Player = 1
    status: GameStatus = "in_progress"
    winning_cells: tuple[tuple[int, int], ...] = ()
    move_history: list[tuple[int, int, Player]] = field(default_factory=list)

    def clone(self) -> ConnectFourState:
        return ConnectFourState(
            board=[row[:] for row in self.board],
            current_player=self.current_player,
            status=self.status,
            winning_cells=self.winning_cells,
            move_history=self.move_history[:],
        )

    @property
    def move_count(self) -> int:
        return len(self.move_history)

    @property
    def is_terminal(self) -> bool:
        return self.status != "in_progress"

    def legal_moves(self) -> list[int]:
        if self.is_terminal:
            return []
        return [c for c in range(COLS) if self.board[0][c] == 0]

    def get_drop_row(self, col: int) -> int | None:
        if not (0 <= col < COLS):
            return None
        for r in range(ROWS - 1, -1, -1):
            if self.board[r][col] == 0:
                return r
        return None

    def apply_move(self, col: int) -> MoveResult:
        if self.is_terminal:
            raise InvalidMoveError(f"Game is already finished with status '{self.status}'.")
        if not isinstance(col, int) or isinstance(col, bool) or not (0 <= col < COLS):
            raise InvalidMoveError(f"Column must be an integer between 0 and {COLS - 1}, got {col!r}.")

        row = self.get_drop_row(col)
        if row is None:
            raise InvalidMoveError(f"Column {col} is full.")

        player = self.current_player
        self.board[row][col] = player
        self.move_history.append((row, col, player))

        win_line = find_winning_line(self.board, row, col, player)
        if win_line:
            self.status = "player_1_win" if player == 1 else "player_2_win"
            self.winning_cells = win_line
        elif all(self.board[0][c] != 0 for c in range(COLS)):
            self.status = "draw"
            self.winning_cells = ()
        else:
            self.current_player = 2 if player == 1 else 1

        return MoveResult(
            row=row,
            col=col,
            player=player,
            status=self.status,
            winning_cells=self.winning_cells,
        )

    def undo_last_move(self) -> tuple[int, int, Player] | None:
        if not self.move_history:
            return None
        row, col, player = self.move_history.pop()
        self.board[row][col] = 0
        self.current_player = player
        self.status = "in_progress"
        self.winning_cells = ()
        return row, col, player

    def winner(self) -> Player | None:
        if self.status == "player_1_win":
            return 1
        if self.status == "player_2_win":
            return 2
        return None

    def to_dict(self) -> dict:
        return {
            "rows": ROWS,
            "cols": COLS,
            "board": [row[:] for row in self.board],
            "current_player": self.current_player,
            "status": self.status,
            "winning_cells": [list(cell) for cell in self.winning_cells],
            "legal_moves": self.legal_moves(),
            "move_count": self.move_count,
            "move_history": [
                {"move_number": i + 1, "row": r, "col": c, "player": p}
                for i, (r, c, p) in enumerate(self.move_history)
            ],
        }

    @classmethod
    def from_moves(cls, cols: list[int]) -> ConnectFourState:
        state = cls()
        for col in cols:
            state.apply_move(col)
        return state

    @classmethod
    def from_board(cls, board: list[list[int]], current_player: Player = 1) -> ConnectFourState:
        if len(board) != ROWS or any(len(r) != COLS for r in board):
            raise ValueError(f"Board must be {ROWS}x{COLS}.")
        state = cls(board=[row[:] for row in board], current_player=current_player)
        # Recompute terminal state safely
        for r in range(ROWS):
            for c in range(COLS):
                p = state.board[r][c]
                if p in (1, 2):
                    line = find_winning_line(state.board, r, c, p)
                    if line:
                        state.status = "player_1_win" if p == 1 else "player_2_win"
                        state.winning_cells = line
                        return state
        if all(state.board[0][c] != 0 for c in range(COLS)):
            state.status = "draw"
        return state


_DIRECTIONS = ((0, 1), (1, 0), (1, 1), (1, -1))


def find_winning_line(
    board: list[list[int]], row: int, col: int, player: int
) -> tuple[tuple[int, int], ...] | None:
    """Return the exact winning 4+ cell coordinates passing through (row, col), or None."""
    for dr, dc in _DIRECTIONS:
        line: list[tuple[int, int]] = [(row, col)]
        for sign in (1, -1):
            nr, nc = row + sign * dr, col + sign * dc
            while 0 <= nr < ROWS and 0 <= nc < COLS and board[nr][nc] == player:
                if sign == 1:
                    line.append((nr, nc))
                else:
                    line.insert(0, (nr, nc))
                nr += sign * dr
                nc += sign * dc
        if len(line) >= WIN_LENGTH:
            return tuple(line)
    return None


def ordered_columns(legal: list[int], center_first: bool = True) -> list[int]:
    """Consistent move ordering used identically by Minimax and Alpha-Beta for fair comparison."""
    if not center_first:
        return list(legal)
    center = COLS // 2
    return sorted(legal, key=lambda c: (abs(c - center), c))
