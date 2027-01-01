from __future__ import annotations

from app.agents.gridworld_agents import (
    run_astar_gridworld,
    run_bfs_gridworld,
    run_qlearning_policy,
    run_random_gridworld,
)
from app.games.gridworld.engine import GridWorldEnv, GridWorldMap
from app.games.gridworld.maps import (
    generate_seeded_map,
    get_canonical_training_map,
    get_heldout_eval_maps,
)
from app.learning.q_learning import QLearningConfig, build_artifact, train_tabular_q_learning


def test_gridworld_wall_collision_and_goal():
    m = GridWorldMap(
        map_id="t1",
        name="Tiny 5x5",
        size=5,
        start=(0, 0),
        goal=(0, 2),
        obstacles={(1, 0)},
    )
    env = GridWorldEnv(m, max_steps=10)
    env.reset()
    # Out-of-bounds up
    res_wall = env.step("up")
    assert res_wall.hit_wall is True
    assert res_wall.next_state == (0, 0)
    # Obstacle down
    res_obs = env.step("down")
    assert res_obs.hit_wall is True
    assert res_obs.next_state == (0, 0)
    # Move to goal
    env.step("right")
    res_goal = env.step("right")
    assert res_goal.terminated is True
    assert res_goal.reward > 0


def test_gridworld_episode_truncation():
    m = generate_seeded_map(size=5, seed=7, obstacle_density=0.1)
    env = GridWorldEnv(m, max_steps=3)
    env.reset()
    truncated = False
    for _ in range(3):
        res = env.step("up")
        truncated = res.truncated
    assert truncated is True


def test_bfs_and_astar_find_valid_paths():
    m = get_canonical_training_map()
    bfs = run_bfs_gridworld(m)
    astar = run_astar_gridworld(m, hazard_aware=True)
    assert bfs.success is True
    assert astar.success is True
    assert bfs.path_length == m.shortest_path_length()
    assert astar.visited_count <= bfs.visited_count


def test_seeded_map_reproducibility():
    m1 = generate_seeded_map(size=8, seed=99)
    m2 = generate_seeded_map(size=8, seed=99)
    assert m1.obstacles == m2.obstacles
    assert m1.rewards == m2.rewards
    assert m1.hazards == m2.hazards
    assert m1.is_solvable()


def test_q_learning_reproducible_and_solves_training_map():
    train_map = get_canonical_training_map()
    cfg = QLearningConfig(episodes=500, seed=42)
    q1, h1 = train_tabular_q_learning(train_map, cfg)
    q2, h2 = train_tabular_q_learning(train_map, cfg)
    assert q1 == q2
    assert h1[-1] == h2[-1]

    res = run_qlearning_policy(train_map, q1, epsilon=0.0, seed=42)
    assert res.success is True
    assert len(res.q_values) > 20

    # Random baseline runs safely
    r = run_random_gridworld(train_map, seed=42, max_steps=20)
    assert r.steps <= 20


def test_heldout_eval_is_distinct_from_training_map():
    train_map = get_canonical_training_map()
    eval_maps = get_heldout_eval_maps()
    assert all(m.map_id != train_map.map_id for m in eval_maps)
    assert all(m.split == "eval" for m in eval_maps)

    art = build_artifact(train_map, eval_maps, QLearningConfig(episodes=200, seed=11))
    assert "sha256_checksum" in art
    assert len(art["heldout_evaluation"]) == len(eval_maps)
