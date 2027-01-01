# Algorithms Reference — AI Arena

## Connect Four
1. **Seeded Random (`c4_random`):** Uniform random draw among legal columns using `random.Random(seed + ply * 997)`.
2. **One-Ply Heuristic (`c4_heuristic`):** Evaluates legal columns for immediate win (+100,000), forced threat block (+5,000), allowing opponent win (−50,000), center preference (+4.5/piece), and 4-cell sliding windows.
3. **Minimax (`c4_minimax`):** Depth-limited search (1–6) with center-first move ordering and **no pruning**.
4. **Alpha-Beta (`c4_alphabeta`):** Exact minimax with alpha-beta cutoffs using **identical** move ordering and static heuristic so node reduction is directly comparable.
5. **Optional LLM (`c4_llm`):** Disabled unless server-side OpenAI or Gemini credentials exist. Uses strict JSON schema validation, legal-move checking, timeouts, and honest failure recording.

## GridWorld
1. **Random Walker (`gw_random`):** Interaction-only baseline picking uniform cardinal actions.
2. **Breadth-First Search (`gw_bfs`):** Known-map planner guaranteeing shortest unweighted hop path (ignores hazard penalties).
3. **A* Search (`gw_astar`):** Known-map planner with admissible Manhattan heuristic and optional hazard penalty edge costs (`+|hazard_penalty|`).
4. **Tabular Q-Learning (`gw_qlearning`):** Model-free off-policy TD control trained offline via epsilon-greedy interaction:
   `Q(s, a) ← Q(s, a) + α [r + γ max_a' Q(s', a') − Q(s, a)]`.
   Evaluated strictly with greedy (`ε = 0`) policy on separate held-out maps.
