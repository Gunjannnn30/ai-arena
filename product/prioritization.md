# RICE Prioritization Matrix

> **Note:** Reach, Impact, Confidence, and Effort numbers are **planning assumptions** for prioritizing MVP scope, not measured user analytics.

Formula: `RICE = (Reach × Impact × Confidence) / Effort`

| Feature | Reach (users/qtr) | Impact (0.25–3) | Confidence | Effort (person-wks) | RICE Score | Priority |
|---|---:|---:|---:|---:|---:|---|
| Connect Four + Minimax / Alpha-Beta | 100 | 3 | 100% | 1.5 | 200.0 | P0 (MVP) |
| Benchmark Lab + Exports + Wilson CI | 90 | 3 | 95% | 1.5 | 171.0 | P0 (MVP) |
| Explain Agent Panel (List + Tree) | 85 | 2 | 90% | 1.0 | 153.0 | P0 (MVP) |
| GridWorld + Offline Q-Learning CLI | 80 | 2 | 90% | 1.2 | 120.0 | P0 (MVP) |
| 3D Board + Accessible 2D Fallback | 90 | 2 | 85% | 1.5 | 102.0 | P0 (MVP) |
| Optional LLM Adapter (BYOK/Server) | 40 | 1 | 75% | 0.8 | 37.5 | P1 (Optional) |
| MCTS Agent + UCT Visualization | 35 | 2 | 70% | 2.0 | 24.5 | P2 (Post-MVP) |
| Deep RL (DQN/PPO) Worker Cluster | 20 | 2 | 50% | 4.0 | 5.0 | Deferred |
