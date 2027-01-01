# AI Arena v2 — Product Requirements Addendum

## Why Othello & 2048?
AI Arena v1 covered **deterministic perfect-information lookahead** (Connect Four Minimax/α-β) and **single-agent planning vs model-free RL** (GridWorld BFS/A*/Q-learning). v2 completes the core taxonomy of classical game AI by adding:
1. **Othello / Reversi → Monte Carlo Tree Search (MCTS):** Demonstrates anytime UCT rollouts, branching territory dynamics, forced passes, and honest empirical estimators (not trained RL).
2. **2048 → Expectimax:** Demonstrates stochastic planning with genuine probability-weighted chance nodes (`p(2)=0.9`, `p(4)=0.1`) rather than assuming an adversarial opponent.

## Tradeoffs & Scope Boundaries
- **Sokoban deferred cleanly:** Documented in [docs/sokoban-roadmap.md](../docs/sokoban-roadmap.md) with zero unfinished navigation items.
- **Serverless batch limits:** Inline Othello and 2048 benchmarks on Vercel Python are capped at 24 matches/episodes per request to respect the 60s function limit.
- **CSS-first 2048:** Prioritizes crisp tile typography, contrast, and zero-WebGL accessibility over unnecessary 3D effects.
- **No fabricated interviews/adoption metrics:** Success metrics (time to first move, game completion, Explain Agent tab usage, benchmark exports) remain defined measurement targets for future pilot testing.
