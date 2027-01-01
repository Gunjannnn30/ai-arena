# Evaluation & Benchmarking Methodology

- **Exact Seed Logging:** Every game, procedural GridWorld map, and benchmark batch persists its integer PRNG seed.
- **First-Player Alternation:** Connect Four benchmarks alternate player 1 and player 2 every match (`a_is_first = i % 2 == 0`) to eliminate first-mover bias.
- **Fair Search Comparison:** Minimax and Alpha-Beta use identical center-first move ordering and static evaluation.
- **Statistical Uncertainty:** Win rates and success rates report 95% **Wilson score confidence intervals**, which remain well-behaved for small sample sizes and extreme proportions.
- **Latency Percentiles:** Mean, median (P50), and P95 move durations in milliseconds.
- **Separate Train vs Held-Out Splits:** Q-learning training metrics (canonical 8×8 map) are strictly separated from held-out evaluation maps (`eval-shifted-wall-8x8`, `eval-hazard-field-8x8`, `eval-open-maze-8x8`).
- **Explicit Information Access:** Every agent discloses `full_board`, `known_map`, `interaction_only`, or `prompt_state` so planner vs RL comparisons are never misleading.
