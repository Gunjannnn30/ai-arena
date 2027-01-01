# Product & Algorithm Metrics Specification

AI Arena strictly separates **Product Telemetry** (how visitors use the lab) from **Algorithm Performance** (how agents play and learn).

## Algorithm Metrics
- **Connect Four Win Rate & 95% Wilson CI:** `wins / (wins + losses + draws)` with position alternation to remove first-mover bias.
- **Latency Distribution:** Mean, median (P50), and P95 per-move decision latency in milliseconds.
- **Search Efficiency:** `nodes_expanded`, `nodes_pruned`, and `pruning_ratio = pruned / (expanded + pruned)`.
- **Reliability Rates:** `timeout_rate`, `invalid_move_rate` (never hidden for LLM outputs).
- **GridWorld Success & Reward:** Goal completion rate, mean steps, mean episode reward, path length, and separate train vs held-out evaluation splits.

## Product Metrics (Privacy-Conscious, No PII)
- **Time to First Game:** Seconds from landing load to first Connect Four move.
- **Game Completion Rate:** `completed_games / total_games_created`.
- **Benchmark Completion Rate:** `completed_benchmarks / total_benchmarks_started`.
- **Agent Selection Mix:** Count of `agent_selected` events per agent ID.
- **User-Reported Clarity (Pilot Metric):** Post-session 5-point Likert score from guided usability checks.
