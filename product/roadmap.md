# Product Roadmap — AI Arena

## Phase 1: MVP (Implemented)
- Server-authoritative Connect Four (Random, Heuristic, Minimax, Alpha-Beta, Optional LLM adapter)
- GridWorld 5×5 / 8×8 / 12×12 (Random, BFS, A*, offline-trained Tabular Q-learning)
- Procedural Three.js 3D boards + accessible 2D fallbacks
- Explain Agent telemetry panel + capped expandable tree + list table
- Bounded Benchmark Experiment Lab with Wilson 95% CIs & CSV/JSON/MD exports
- Full CI workflows, Alembic migrations, product & architecture docs

## Phase 2: Version 1.1 (Planned)
- Transposition tables & iterative deepening for Alpha-Beta depth 6–7
- Interactive browser-triggered mini training visualizer (bounded episode cap)
- Shareable read-only permalink cards for completed benchmark runs
- Additional GridWorld presets (stochastic slip probability `p`)

## Phase 3: Future Research Extensions
- Third game environment (Tic-Tac-Toe or Othello/Reversi) using the shared agent contract
- Monte Carlo Tree Search (MCTS) with UCT exploration factor inspector
- Multi-seed statistical significance testing (paired bootstrap / McNemar test)
- Optional persistent worker queue (Redis/Celery or managed cron worker) for larger research batches
