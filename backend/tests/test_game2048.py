from __future__ import annotations

import pytest

from app.agents.expectimax.game2048_agents import (
    Expectimax2048Agent,
    Greedy2048Agent,
    Heuristic2048Agent,
    Random2048Agent,
)
from app.games.game2048.engine import (
    Game2048State,
    Invalid2048MoveError,
    is_game_over,
    preview_slide,
    slide_and_merge_line,
)


def test_slide_and_merge_rules_single_merge_per_tile():
    assert slide_and_merge_line([2, 2, 2, 2]) == ([4, 4, 0, 0], 8, True)
    assert slide_and_merge_line([4, 2, 2, 0]) == ([4, 4, 0, 0], 4, True)
    assert slide_and_merge_line([2, 0, 0, 2]) == ([4, 0, 0, 0], 4, True)
    assert slide_and_merge_line([2, 4, 8, 16]) == ([2, 4, 8, 16], 0, False)


def test_preview_slide_all_four_directions():
    board = [
        [2, 2, 0, 0],
        [4, 0, 0, 4],
        [0, 0, 0, 0],
        [2, 0, 0, 0],
    ]
    left, sl, cl = preview_slide(board, "left")
    assert left[0] == [4, 0, 0, 0] and left[1] == [8, 0, 0, 0] and sl == 12 and cl

    right, sr, cr = preview_slide(board, "right")
    assert right[0] == [0, 0, 0, 4] and right[1] == [0, 0, 0, 8] and sr == 12 and cr

    up, _, cu = preview_slide(board, "up")
    assert up[0][0] == 2 and up[1][0] == 4 and up[2][0] == 2 and cu

    down, _, cd = preview_slide(board, "down")
    assert down[3][0] == 2 and down[2][0] == 4 and down[1][0] == 2 and cd


def test_noop_move_rejected_and_no_spawn():
    st = Game2048State(
        board=[
            [2, 4, 8, 16],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
        ],
        seed=10,
    )
    with pytest.raises(Invalid2048MoveError):
        st.apply_move("up")
    assert st.move_count == 0
    assert len(st.spawns) == 0


def test_seeded_reproducibility_and_spawn_distribution():
    g1 = Game2048State.new_game(seed=777)
    g2 = Game2048State.new_game(seed=777)
    assert g1.board == g2.board

    twos = 0
    total = 200
    for s in range(total):
        g = Game2048State.new_game(seed=s, prob_two=0.9)
        for sp in g.spawns:
            if sp["value"] == 2:
                twos += 1
    ratio = twos / (total * 2)
    assert 0.80 <= ratio <= 0.96


def test_game_over_detection():
    stuck = [
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
    ]
    assert is_game_over(stuck) is True


def test_2048_agents_and_expectimax_chance_nodes():
    st = Game2048State.new_game(seed=42)
    for agent in (Random2048Agent(), Greedy2048Agent(), Heuristic2048Agent()):
        dec = agent.choose_move(st, seed=42)
        assert dec.selected_action in st.legal_moves()

    exp = Expectimax2048Agent(default_depth=2, max_nodes=800, max_chance_cells=4)
    dec = exp.choose_move(st, seed=42, depth=2, time_limit_ms=1500)
    assert dec.selected_action in st.legal_moves()
    assert dec.diagnostics["chance_nodes"] > 0
    assert dec.diagnostics["decision_nodes"] > 0
    assert dec.diagnostics["chance_sampling_applied"] is True
    assert dec.configuration["prob_two"] == 0.9
