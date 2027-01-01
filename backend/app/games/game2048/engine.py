from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Literal

SIZE = 4
Direction = Literal["up", "down", "left", "right"]
DIRECTIONS: tuple[Direction, ...] = ("up", "down", "left", "right")


class Invalid2048MoveError(ValueError):
    """Raised when a 2048 move is invalid or no tiles can slide/merge."""


def slide_and_merge_line(line: list[int]) -> tuple[list[int], int, bool]:
    """Slide a 4-cell row/column LEFT, merging equal adjacent tiles at most once per move.

    Returns (new_line, score_gained, changed).
    """
    non_zero = [v for v in line if v != 0]
    merged: list[int] = []
    score = 0
    i = 0
    while i < len(non_zero):
        if i + 1 < len(non_zero) and non_zero[i] == non_zero[i + 1]:
            val = non_zero[i] * 2
            merged.append(val)
            score += val
            i += 2  # Each tile merges at most once per move
        else:
            merged.append(non_zero[i])
            i += 1
    while len(merged) < SIZE:
        merged.append(0)
    return merged, score, merged != line


def preview_slide(board: list[list[int]], direction: Direction) -> tuple[list[list[int]], int, bool]:
    """Apply a directional slide WITHOUT spawning a new tile. Pure helper shared by Expectimax."""
    if direction not in DIRECTIONS:
        raise Invalid2048MoveError(f"Unknown direction: {direction!r}")

    nxt = [r[:] for r in board]
    total_score = 0
    changed = False

    if direction == "left":
        for r in range(SIZE):
            new_row, sc, ch = slide_and_merge_line(nxt[r])
            nxt[r] = new_row
            total_score += sc
            changed = changed or ch
    elif direction == "right":
        for r in range(SIZE):
            rev = list(reversed(nxt[r]))
            new_rev, sc, ch = slide_and_merge_line(rev)
            nxt[r] = list(reversed(new_rev))
            total_score += sc
            changed = changed or ch
    elif direction == "up":
        for c in range(SIZE):
            col = [nxt[r][c] for r in range(SIZE)]
            new_col, sc, ch = slide_and_merge_line(col)
            for r in range(SIZE):
                nxt[r][c] = new_col[r]
            total_score += sc
            changed = changed or ch
    elif direction == "down":
        for c in range(SIZE):
            col = [nxt[r][c] for r in range(SIZE - 1, -1, -1)]
            new_col, sc, ch = slide_and_merge_line(col)
            new_col_rev = list(reversed(new_col))
            for r in range(SIZE):
                nxt[r][c] = new_col_rev[r]
            total_score += sc
            changed = changed or ch

    return nxt, total_score, changed


def empty_cells(board: list[list[int]]) -> list[tuple[int, int]]:
    return [(r, c) for r in range(SIZE) for c in range(SIZE) if board[r][c] == 0]


def legal_directions(board: list[list[int]]) -> list[Direction]:
    return [d for d in DIRECTIONS if preview_slide(board, d)[2]]


def max_tile(board: list[list[int]]) -> int:
    return max(max(row) for row in board)


def is_game_over(board: list[list[int]]) -> bool:
    return len(legal_directions(board)) == 0


@dataclass
class Game2048State:
    """Authoritative, seeded, stochastic 4x4 2048 state."""

    board: list[list[int]] = field(default_factory=lambda: [[0 for _ in range(SIZE)] for _ in range(SIZE)])
    score: int = 0
    move_count: int = 0
    seed: int = 42
    prob_two: float = 0.9
    won_2048: bool = False
    keep_playing: bool = True
    status: Literal["in_progress", "game_over"] = "in_progress"
    spawns: list[dict] = field(default_factory=list)
    move_history: list[dict] = field(default_factory=list)

    @classmethod
    def new_game(cls, seed: int = 42, prob_two: float = 0.9) -> Game2048State:
        st = cls(seed=seed, prob_two=prob_two)
        rng = random.Random(seed)
        st._spawn_tile(rng, step_index=0)
        st._spawn_tile(rng, step_index=1)
        return st

    def clone(self) -> Game2048State:
        return Game2048State(
            board=[r[:] for r in self.board],
            score=self.score,
            move_count=self.move_count,
            seed=self.seed,
            prob_two=self.prob_two,
            won_2048=self.won_2048,
            keep_playing=self.keep_playing,
            status=self.status,
            spawns=[dict(s) for s in self.spawns],
            move_history=[dict(m) for m in self.move_history],
        )

    def _spawn_tile(self, rng: random.Random, step_index: int) -> dict | None:
        empties = empty_cells(self.board)
        if not empties:
            return None
        r, c = rng.choice(empties)
        val = 2 if rng.random() < self.prob_two else 4
        self.board[r][c] = val
        info = {"step": step_index, "row": r, "col": c, "value": val}
        self.spawns.append(info)
        return info

    def legal_moves(self) -> list[Direction]:
        if self.status == "game_over":
            return []
        return legal_directions(self.board)

    def apply_move(
        self,
        direction: Direction,
        *,
        actor_id: str | None = None,
        forced_spawn: tuple[int, int, int] | None = None,
    ) -> dict:
        if self.status == "game_over":
            raise Invalid2048MoveError("Game is already over.")
        nxt, gained, changed = preview_slide(self.board, direction)
        if not changed:
            raise Invalid2048MoveError(f"Move '{direction}' causes no tile movement or merge.")

        prev_board = [r[:] for r in self.board]
        self.board = nxt
        self.score += gained
        self.move_count += 1

        # Deterministic PRNG keyed to (seed, move_count) for reproducible transitions
        if forced_spawn is not None:
            sr, sc, sval = forced_spawn
            self.board[sr][sc] = sval
            spawn = {"step": self.move_count + 1, "row": sr, "col": sc, "value": sval}
            self.spawns.append(spawn)
        else:
            rng = random.Random(self.seed + self.move_count * 10007)
            spawn = self._spawn_tile(rng, step_index=self.move_count + 1)

        if max_tile(self.board) >= 2048:
            self.won_2048 = True
        if is_game_over(self.board):
            self.status = "game_over"

        entry = {
            "move_number": self.move_count,
            "direction": direction,
            "actor_id": actor_id or "human",
            "score_gained": gained,
            "score_after": self.score,
            "max_tile": max_tile(self.board),
            "spawn": spawn,
            "prev_board": prev_board,
            "board_after": [r[:] for r in self.board],
        }
        self.move_history.append(entry)
        return entry

    def to_dict(self) -> dict:
        return {
            "size": SIZE,
            "board": [r[:] for r in self.board],
            "score": self.score,
            "highest_tile": max_tile(self.board),
            "move_count": self.move_count,
            "seed": self.seed,
            "prob_two": self.prob_two,
            "won_2048": self.won_2048,
            "keep_playing": self.keep_playing,
            "status": self.status,
            "legal_moves": self.legal_moves(),
            "empty_count": len(empty_cells(self.board)),
        }
