from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal

SIZE = 8
Player = Literal[1, 2]  # 1 = Black (Graphite), 2 = White (Ivory)
OthelloStatus = Literal["in_progress", "player_1_win", "player_2_win", "draw"]

DIRECTIONS: tuple[tuple[int, int], ...] = (
    (-1, -1), (-1, 0), (-1, 1),
    (0, -1),           (0, 1),
    (1, -1),  (1, 0),  (1, 1),
)


class InvalidOthelloMoveError(ValueError):
    """Raised when an Othello move violates official rules."""


@dataclass(frozen=True)
class OthelloMoveResult:
    row: int
    col: int
    player: Player
    flipped: tuple[tuple[int, int], ...]
    passed_players: tuple[int, ...]
    next_player: Player
    status: OthelloStatus


def _initial_board() -> list[list[int]]:
    board = [[0 for _ in range(SIZE)] for _ in range(SIZE)]
    # Standard World Othello Federation opening
    board[3][3] = 2  # White (Ivory)
    board[3][4] = 1  # Black (Graphite)
    board[4][3] = 1  # Black (Graphite)
    board[4][4] = 2  # White (Ivory)
    return board


def coord_label(row: int, col: int) -> str:
    return f"{chr(ord('A') + col)}{row + 1}"


def opponent_of(player: Player) -> Player:
    return 2 if player == 1 else 1


@dataclass
class OthelloState:
    """Authoritative, graphics-independent 8x8 Othello / Reversi game state.

    board[r][c]: 0 = empty, 1 = Black (Graphite, moves first), 2 = White (Ivory).
    """

    board: list[list[int]] = field(default_factory=_initial_board)
    current_player: Player = 1
    status: OthelloStatus = "in_progress"
    move_history: list[dict] = field(default_factory=list)
    last_passed_players: tuple[int, ...] = ()

    def clone(self) -> OthelloState:
        return OthelloState(
            board=[r[:] for r in self.board],
            current_player=self.current_player,
            status=self.status,
            move_history=[dict(m) for m in self.move_history],
            last_passed_players=self.last_passed_players,
        )

    @property
    def is_terminal(self) -> bool:
        return self.status != "in_progress"

    @property
    def move_count(self) -> int:
        return sum(1 for m in self.move_history if not m.get("pass"))

    def disc_counts(self) -> tuple[int, int]:
        p1 = 0
        p2 = 0
        for row in self.board:
            for cell in row:
                if cell == 1:
                    p1 += 1
                elif cell == 2:
                    p2 += 1
        return p1, p2

    def get_flips(self, row: int, col: int, player: Player | None = None) -> list[tuple[int, int]]:
        """Return all opponent disc coordinates captured if `player` plays at (row, col)."""
        p = player if player is not None else self.current_player
        if not (0 <= row < SIZE and 0 <= col < SIZE) or self.board[row][col] != 0:
            return []
        opp = opponent_of(p)
        flipped: list[tuple[int, int]] = []
        for dr, dc in DIRECTIONS:
            line: list[tuple[int, int]] = []
            nr, nc = row + dr, col + dc
            while 0 <= nr < SIZE and 0 <= nc < SIZE and self.board[nr][nc] == opp:
                line.append((nr, nc))
                nr += dr
                nc += dc
            if line and 0 <= nr < SIZE and 0 <= nc < SIZE and self.board[nr][nc] == p:
                flipped.extend(line)
        return flipped

    def legal_moves(self, player: Player | None = None) -> list[tuple[int, int]]:
        if self.is_terminal:
            return []
        p = player if player is not None else self.current_player
        moves: list[tuple[int, int]] = []
        for r in range(SIZE):
            for c in range(SIZE):
                if self.board[r][c] == 0 and self.get_flips(r, c, p):
                    moves.append((r, c))
        return moves

    def legal_move_details(self, player: Player | None = None) -> dict[str, int]:
        p = player if player is not None else self.current_player
        return {f"{r},{c}": len(self.get_flips(r, c, p)) for r, c in self.legal_moves(p)}

    def _finalize_status(self) -> OthelloStatus:
        p1, p2 = self.disc_counts()
        if p1 > p2:
            self.status = "player_1_win"
        elif p2 > p1:
            self.status = "player_2_win"
        else:
            self.status = "draw"
        return self.status

    def apply_move(self, row: int, col: int, *, actor_id: str | None = None) -> OthelloMoveResult:
        if self.is_terminal:
            raise InvalidOthelloMoveError(f"Game is already finished with status '{self.status}'.")
        if (
            not isinstance(row, int)
            or not isinstance(col, int)
            or isinstance(row, bool)
            or isinstance(col, bool)
            or not (0 <= row < SIZE and 0 <= col < SIZE)
        ):
            raise InvalidOthelloMoveError(f"Move ({row!r}, {col!r}) is out of bounds.")

        flips = self.get_flips(row, col, self.current_player)
        if not flips:
            raise InvalidOthelloMoveError(f"Illegal Othello move at {coord_label(row, col)}.")

        player = self.current_player
        self.board[row][col] = player
        for fr, fc in flips:
            self.board[fr][fc] = player

        self.move_history.append(
            {
                "move_number": self.move_count + 1,
                "player": player,
                "actor_id": actor_id or "player",
                "row": row,
                "col": col,
                "label": coord_label(row, col),
                "flipped": [[fr, fc] for fr, fc in flips],
                "pass": False,
            }
        )

        # Turn advancement with forced-pass detection
        passed: list[int] = []
        opp = opponent_of(player)
        if self.legal_moves(opp):
            self.current_player = opp
        elif self.legal_moves(player):
            passed.append(opp)
            self.current_player = player
            self.move_history.append(
                {
                    "move_number": self.move_count,
                    "player": opp,
                    "actor_id": "system",
                    "row": -1,
                    "col": -1,
                    "label": "PASS",
                    "flipped": [],
                    "pass": True,
                }
            )
        else:
            passed.append(opp)
            self._finalize_status()

        self.last_passed_players = tuple(passed)
        return OthelloMoveResult(
            row=row,
            col=col,
            player=player,
            flipped=tuple(flips),
            passed_players=tuple(passed),
            next_player=self.current_player,
            status=self.status,
        )

    def winner(self) -> Player | None:
        if self.status == "player_1_win":
            return 1
        if self.status == "player_2_win":
            return 2
        return None

    def to_dict(self) -> dict:
        p1, p2 = self.disc_counts()
        legal = self.legal_moves()
        last_real = next((m for m in reversed(self.move_history) if not m.get("pass")), None)
        return {
            "size": SIZE,
            "board": [r[:] for r in self.board],
            "current_player": self.current_player,
            "status": self.status,
            "p1_count": p1,
            "p2_count": p2,
            "legal_moves": [[r, c] for r, c in legal],
            "legal_flip_counts": {f"{r},{c}": len(self.get_flips(r, c)) for r, c in legal},
            "last_move": last_real,
            "last_passed_players": list(self.last_passed_players),
            "move_count": self.move_count,
        }

    @classmethod
    def from_moves(cls, moves: list[tuple[int, int]]) -> OthelloState:
        st = cls()
        for r, c in moves:
            st.apply_move(r, c)
        return st

    @classmethod
    def from_board(
        cls,
        board: list[list[int]],
        current_player: Player = 1,
        *,
        status: OthelloStatus | None = None,
    ) -> OthelloState:
        if len(board) != SIZE or any(len(r) != SIZE for r in board):
            raise ValueError(f"Othello board must be {SIZE}x{SIZE}.")
        st = cls(board=[r[:] for r in board], current_player=current_player)
        if status is not None:
            st.status = status
        elif not st.legal_moves(current_player) and not st.legal_moves(opponent_of(current_player)):
            st._finalize_status()
        elif not st.legal_moves(current_player):
            st.current_player = opponent_of(current_player)
        return st
