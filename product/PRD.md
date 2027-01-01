# Product Requirements Document (PRD) — AI Arena

**Full Title:** AI Arena — Game Intelligence & Agent Benchmarking Platform  
**Author:** Gunjan Jain  
**Status:** MVP Implemented  
**Date:** 2027-01-01

## 1. Problem Statement
Most AI game demos fall into one of two extremes: opaque playable toys that hide how an agent chose its move, or academic Python scripts without an accessible interface for inspecting tradeoffs or reproducing head-to-head results. Learners, engineers, and technical reviewers need a single interactive laboratory where they can play against agents, inspect actual search/learning telemetry, and run statistically grounded benchmarks with zero setup friction.

## 2. Target Users
- **AI Learners & Students:** Exploring minimax, alpha-beta pruning, BFS, A*, and tabular Q-learning interactively.
- **ML & Game AI Engineers:** Comparing search efficiency, latency distributions, pruning ratios, and held-out generalization.
- **Technical Product Managers & Recruiters:** Evaluating end-to-end AI engineering rigor, product framing, and honest evaluation.

## 3. Jobs To Be Done (JTBD)
1. When learning adversarial search, I want to see how alpha-beta pruning reduces expanded nodes without changing the move score, so I can build intuition about compute efficiency.
2. When evaluating reinforcement learning, I want held-out map results separated from training map results, so I understand real generalization limits.
3. When comparing agents, I want seeded, position-alternated batches with confidence intervals and downloadable reports, so I can cite reproducible evidence.

## 4. Goals & Non-Goals
**Goals**
- Complete, server-authoritative Connect Four and GridWorld environments independent of rendering.
- Transparent Explain Agent telemetry strictly backed by actual algorithm outputs.
- Offline CPU-trainable tabular Q-learning with bundled checksummed artifact.
- Bounded background Benchmark Experiment Lab with CSV, JSON, and Markdown exports.
- Optional procedural Three.js 3D views with fast accessible 2D fallbacks.

**Non-Goals**
- Deep RL (DQN/PPO) GPU training clusters or arbitrary user-submitted Python execution.
- Multiplayer matchmaking, user accounts, or paid billing workflows.
- Mandatory LLM API keys for core functionality.

## 5. Functional Requirements & Acceptance Criteria
- **FR1 — Connect Four:** 6×7 board, gravity, H/V/D win & draw detection, Human vs AI / AI vs AI / Human vs Human, undo, replay, keyboard 1–7 controls.
- **FR2 — GridWorld:** 5×5 / 8×8 / 12×12 grids, editable obstacles/rewards/hazards/start/goal, solvability check, BFS, A*, Random, Tabular Q-learning with cell Q-value inspection.
- **FR3 — Decision Inspection:** Legal moves, evaluated scores, search depth, nodes expanded/pruned, latency, expandable capped tree (≤60 nodes) + accessible list table.
- **FR4 — Benchmarks:** Seeded runs, alternating first player, bounded matches (≤500) and concurrent jobs (≤2), cancellation, 95% Wilson CI, CSV/JSON/MD exports.
- **FR5 — Session Isolation:** Anonymous HTTP-only session cookie, hashed tokens, CSRF header validation, automatic expiration.

## 6. MVP Boundaries & Risks
- **Risk:** Tabular Q-learning fails on unseen obstacle shifts. *Mitigation:* Document explicitly, separate train/eval splits, surface 66.7% held-out success honestly.
- **Risk:** Long benchmark jobs saturate free-tier CPU. *Mitigation:* Cap matches (500), depth (6), concurrency (2), and enforce per-move timeouts.
- **Risk:** WebGL crashes on low-power devices. *Mitigation:* Context-loss detection and instant 2D accessible fallback.
