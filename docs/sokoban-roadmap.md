# Future Extension: Sokoban (Planning & Deadlock Detection)

> **Status:** Roadmap specification only — intentionally not linked in active navigation until the four core games are complete and verified.

## Proposed Game Rules
- Pushable-box grid puzzle (player moves in 4 cardinal directions; pushing a box requires an open target tile behind it).
- Episode succeeds when every goal target holds a box; pulling is forbidden.

## Planned AI Concepts
1. **A* Search with Lower-Bound Heuristic:** Minimum-cost bipartite matching (Hungarian / Manhattan greedy) from boxes to goal squares.
2. **Deadlock Detection:**
   - **Freeze deadlocks:** Box trapped in a non-goal corner.
   - **Wall-line deadlocks:** Box pushed along an edge lacking a goal square.
3. **Level Validation:** Automated solvability check before exposing custom levels.
4. **Metrics:** Nodes expanded, deadlocks pruned, push count vs optimal pushes, solve rate across microban benchmark subsets.
