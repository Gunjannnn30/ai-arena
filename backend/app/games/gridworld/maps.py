from __future__ import annotations

import random

from app.games.gridworld.engine import CellCoord, GridWorldMap, RewardConfig


def generate_seeded_map(
    size: int = 8,
    seed: int = 42,
    obstacle_density: float = 0.2,
    num_rewards: int = 2,
    num_hazards: int = 2,
    map_id: str | None = None,
    name: str | None = None,
    split: str = "custom",
    reward_config: RewardConfig | None = None,
) -> GridWorldMap:
    """Generate a guaranteed-solvable seeded GridWorld map."""
    if size not in (5, 8, 12):
        raise ValueError("Grid size must be 5, 8, or 12.")

    rng = random.Random(seed)
    start: CellCoord = (0, 0)
    goal: CellCoord = (size - 1, size - 1)
    rc = reward_config or RewardConfig()

    for attempt in range(40):
        density = max(0.05, obstacle_density - (attempt * 0.015 if attempt > 15 else 0.0))
        obstacles: set[CellCoord] = set()
        candidates = [
            (r, c)
            for r in range(size)
            for c in range(size)
            if (r, c) not in (start, goal)
        ]
        for cell in candidates:
            if rng.random() < density:
                obstacles.add(cell)

        free_cells = [c for c in candidates if c not in obstacles]
        rng.shuffle(free_cells)

        rewards = set(free_cells[: min(num_rewards, len(free_cells))])
        remaining = [c for c in free_cells if c not in rewards]
        hazards = set(remaining[: min(num_hazards, len(remaining))])

        grid_map = GridWorldMap(
            map_id=map_id or f"grid-{size}x{size}-s{seed}",
            name=name or f"{size}×{size} Seeded Map #{seed}",
            size=size,
            start=start,
            goal=goal,
            obstacles=obstacles,
            rewards=rewards,
            hazards=hazards,
            seed=seed,
            split=split,  # type: ignore[arg-type]
            reward_config=rc,
        )
        if grid_map.is_solvable():
            return grid_map

    # Deterministic open fallback (always solvable)
    return GridWorldMap(
        map_id=map_id or f"grid-{size}x{size}-s{seed}",
        name=name or f"{size}×{size} Open Map #{seed}",
        size=size,
        start=start,
        goal=goal,
        obstacles=set(),
        rewards=set(),
        hazards=set(),
        seed=seed,
        split=split,  # type: ignore[arg-type]
        reward_config=rc,
    )


def get_canonical_training_map() -> GridWorldMap:
    """Canonical 8x8 training map for the bundled tabular Q-learning agent."""
    return GridWorldMap(
        map_id="train-canonical-8x8",
        name="Training Lab 8×8 (Canonical)",
        size=8,
        start=(0, 0),
        goal=(7, 7),
        obstacles={
            (1, 2), (2, 2), (3, 2), (4, 2),
            (2, 5), (3, 5), (4, 5), (5, 5),
            (5, 1), (6, 3), (1, 6),
        },
        rewards={(0, 4), (6, 1)},
        hazards={(3, 3), (5, 6), (2, 7)},
        seed=2027,
        split="train",
    )


def get_heldout_eval_maps() -> list[GridWorldMap]:
    """Held-out evaluation maps strictly separated from the training map."""
    return [
        GridWorldMap(
            map_id="eval-shifted-wall-8x8",
            name="Eval: Shifted Corridor 8×8",
            size=8,
            start=(0, 0),
            goal=(7, 7),
            obstacles={
                (1, 2), (2, 2), (3, 2), (5, 2),  # gap shifted from row 5 to row 4
                (2, 5), (3, 5), (4, 5), (5, 5),
                (6, 3), (1, 6), (4, 0),
            },
            rewards={(0, 4), (6, 1)},
            hazards={(3, 3), (5, 6)},
            seed=3001,
            split="eval",
        ),
        GridWorldMap(
            map_id="eval-hazard-field-8x8",
            name="Eval: Hazard Field 8×8",
            size=8,
            start=(0, 0),
            goal=(7, 7),
            obstacles={
                (1, 3), (2, 3), (3, 3),
                (4, 1), (4, 2), (4, 5),
                (5, 5), (6, 5),
            },
            rewards={(2, 6), (6, 2)},
            hazards={(2, 1), (3, 6), (5, 3), (6, 6)},
            seed=3002,
            split="eval",
        ),
        GridWorldMap(
            map_id="eval-open-maze-8x8",
            name="Eval: Open Maze 8×8",
            size=8,
            start=(0, 0),
            goal=(7, 7),
            obstacles={
                (0, 3), (1, 3), (2, 1), (2, 5),
                (3, 4), (4, 4), (5, 2), (6, 4),
            },
            rewards={(1, 5), (5, 0)},
            hazards={(2, 3), (6, 6)},
            seed=3003,
            split="eval",
        ),
    ]


def get_preset_maps() -> list[GridWorldMap]:
    return [
        get_canonical_training_map(),
        generate_seeded_map(size=5, seed=101, obstacle_density=0.22, num_rewards=1, num_hazards=1,
                            map_id="preset-5x5-starter", name="Starter Arena 5×5"),
        generate_seeded_map(size=12, seed=404, obstacle_density=0.20, num_rewards=3, num_hazards=4,
                            map_id="preset-12x12-lab", name="Research Labyrinth 12×12"),
        *get_heldout_eval_maps(),
    ]
