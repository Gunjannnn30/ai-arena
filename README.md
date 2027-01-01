# AI Arena v2 — Game Intelligence & Agent Benchmarking Platform

> **Explore how AI agents think and play** across four playable environments — **Connect Four**, **GridWorld**, **Othello / Reversi**, and **2048** — spotlighting Minimax & Alpha-Beta pruning, BFS/A* & Tabular Q-Learning, **Monte Carlo Tree Search (UCT)**, and **Expectimax stochastic search**.

Built by **Gunjan Jain** ([@Gunjannnn30](https://github.com/Gunjannnn30)) · Zero Docker required · Zero paid API keys required.

[![Backend CI](https://github.com/Gunjannnn30/ai-arena/actions/workflows/backend.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/backend.yml)
[![Frontend CI](https://github.com/Gunjannnn30/ai-arena/actions/workflows/frontend.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/frontend.yml)
[![E2E Playwright](https://github.com/Gunjannnn30/ai-arena/actions/workflows/e2e.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6D5EF9.svg)](LICENSE)

## Live Links
- **Frontend (Vercel Next.js 15):** [https://ai-arena-web-one.vercel.app](https://ai-arena-web-one.vercel.app)
- **Game Arena Gallery (4 Games):** [https://ai-arena-web-one.vercel.app/arena](https://ai-arena-web-one.vercel.app/arena)
- **Othello (3D + MCTS):** [https://ai-arena-web-one.vercel.app/othello](https://ai-arena-web-one.vercel.app/othello)
- **2048 (Expectimax):** [https://ai-arena-web-one.vercel.app/2048](https://ai-arena-web-one.vercel.app/2048)
- **Backend API (Vercel Python 3.12):** [https://ai-arena-api.vercel.app](https://ai-arena-api.vercel.app)
- **Health Endpoint:** [https://ai-arena-api.vercel.app/health](https://ai-arena-api.vercel.app/health)
- **Swagger OpenAPI Docs:** [https://ai-arena-api.vercel.app/docs](https://ai-arena-api.vercel.app/docs)

---

## Four Games · Four AI Paradigms

| Game | AI Paradigm | Agents Included | Views |
|---|---|---|---|
| **Connect Four** | Adversarial Search | Seeded Random, One-Ply Heuristic, Minimax, Alpha-Beta Pruning, Optional LLM | Procedural 3D + 2D CVD-safe |
| **GridWorld** | Pathfinding & RL | Random Walker, BFS Planner, Hazard-Aware A*, Offline Tabular Q-Learning | 2D Editor + Isometric 3D |
| **Othello / Reversi** | Monte Carlo Search | Seeded Random, Greedy Flips, Strategic Heuristic, Alpha-Beta, **MCTS (UCT)** | 3D Emerald-Teal Felt + 2D |
| **2048** | Stochastic Search | Random Slide, Greedy Score, Corner Heuristic, **Expectimax (Chance Nodes)** | Accessible CSS Grid (no WebGL) |

*Planned next extension (documented only, not linked in active navigation):* **Sokoban** — see [`docs/sokoban-roadmap.md`](docs/sokoban-roadmap.md).

---

## Architecture

```mermaid
flowchart LR
  User["Browser (Desktop / Mobile)"] --> Web["Next.js 15 + React Three Fiber (Vercel)"]
  Web --> Proxy["Same-Origin Proxy (/api/proxy/*)"]
  Proxy --> API["FastAPI Backend (Vercel Python 3.12)"]
  API --> C4["Connect Four · Minimax / α-β"]
  API --> GW["GridWorld · BFS / A* / Q-Learning"]
  API --> OTH["Othello · MCTS (UCT) / α-β"]
  API --> G2048["2048 · Expectimax (Chance Nodes)"]
  API --> Bench["Benchmark Lab v2 (Exports + Wilson CI)"]
  API --> Snap["HMAC-SHA256 v2 Snapshots"]
  API --> DB["PostgreSQL (durable) / Ephemeral SQLite"]
```

---

## Measured Benchmark Results (Real Local Runs)

All numbers below were produced directly by reproducible scripts in `backend/scripts/` and saved to [`experiments/reports/`](experiments/reports/) — **never hardcoded**.

### 1. Connect Four — Minimax vs. Alpha-Beta (Identical Center-First Ordering)

| Position | Depth | Score Match | Minimax Nodes | Alpha-Beta Nodes | Pruned | Reduction | Minimax ms | Alpha-Beta ms |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|
| `empty_board` | 3 | `15.0` | 399 | 81 | 66 | **79.7%** | 19.63 | 4.09 |
| `empty_board` | 4 | `-3.5` | 2,800 | 229 | 429 | **91.8%** | 132.72 | 8.92 |
| `mid_opening_3ply` | 4 | `-46.5` | 2,799 | 709 | 557 | **74.7%** | 140.54 | 33.03 |
| `tactical_6ply` | 4 | `-124.0` | 2,687 | 429 | 508 | **84.0%** | 123.62 | 18.18 |

### 2. GridWorld — Tabular Q-Learning (`qtable-8x8-v1`, Seed `2027`, 800 Episodes)
- **SHA-256 Checksum:** `acd22fee1ac9098298692dec16fdadf6c2b03400ef4d9aab53560f37b801a22f`
- **Training Map Eval:** Solved in **14 steps**, reward `11.44` (converged ≥90% by episode `200`, `53` states)
- **Held-Out Unseen Maps (3 layouts):** **66.7% success (2/3)** — transparently exposing tabular RL generalization limits on shifted obstacles.

### 3. Othello / Reversi (Alternated First Player, Standard 4-Disc Opening)

| Matchup | n | Seed | Record (A–B–D) | Win Rate A (95% Wilson CI) | Mean ms (A / B) |
|---|---:|---:|:---:|---:|---:|
| Greedy vs Random | 10 | 5001 | 7–3–0 | **70.0%** `[39.7%–89.2%]` | 0.08 / 0.08 |
| Strategic Heuristic vs Greedy | 10 | 5002 | 10–0–0 | **100.0%** `[72.3%–100.0%]` | 2.51 / 0.09 |
| Alpha-Beta (d=2) vs Greedy | 6 | 5003 | 6–0–0 | **100.0%** `[61.0%–100.0%]` | 5.86 / 0.09 |
| MCTS (80 sims) vs Random | 6 | 5004 | 6–0–0 | **100.0%** `[61.0%–100.0%]` | 274.98 / 0.09 |
| MCTS (80 sims) vs Greedy | 6 | 5005 | 5–1–0 | **83.3%** `[43.7%–97.0%]` | 272.69 / 0.11 |

> *MCTS Note:* Uses genuine 4-phase UCT Selection, Expansion, uniform random Simulation, and player-aligned Backpropagation (**not** trained RL). Root values are empirical rollout means on `[-1, +1]`.

### 4. 2048 — Expectimax vs. Baselines (Paired Seed Base `7001`, `p(2)=0.9`, `p(4)=0.1`)

| Agent | Depth | Episodes | Mean Score | Median Score | Max Score | Peak Tile | Tile Distribution | Mean ms | Chance Nodes |
|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
| Random Legal Slide | 0 | 12 | 1,506.7 | 1,318.0 | 2,840 | 256 | `{64: 3, 128: 6, 256: 3}` | 0.04 | 0 |
| Greedy Score | 1 | 12 | 4,337.3 | 3,526.0 | 7,964 | 512 | `{128: 3, 256: 4, 512: 5}` | 0.07 | 0 |
| Corner Heuristic | 1 | 12 | 5,557.3 | 4,900.0 | 8,620 | 512 | `{256: 7, 512: 5}` | 0.12 | 0 |
| **Expectimax** | 2 | 6 | **10,419.3** | **10,388.0** | **10,600** | **1024** | `{1024: 6}` | 4.86 | **517,433** |

> *Expectimax Note:* Genuine chance nodes weight tile spawns by probability; when empty cells exceed `max_chance_cells` (6), probabilities are renormalized over a deterministic subset and disclosed explicitly in diagnostics. Paired seeds match initial boards, but spawn streams diverge once agents choose different moves.

---

## Screenshots (Real Captures)

| Game Arena v2 Gallery (4 Games) | Othello 3D Strategy Board |
|---|---|
| ![Game Arena v2 Gallery](docs/screenshots/arena-gallery-v2.png) | ![Othello 3D Strategy Board](docs/screenshots/othello-3d.png) |

| Othello 2D + MCTS Explain Agent | 2048 Studio + Expectimax Telemetry |
|---|---|
| ![Othello MCTS Explain](docs/screenshots/othello-mcts-explain.png) | ![2048 Expectimax](docs/screenshots/game2048-expectimax.png) |

| Landing Page (3D Connect Four) | GridWorld Isometric 3D |
|---|---|
| ![Landing Page](docs/screenshots/landing-desktop.png) | ![GridWorld Isometric 3D](docs/screenshots/gridworld-3d.png) |

| Benchmark Experiment Lab | Tabular Q-Learning Curve |
|---|---|
| ![Benchmark Lab](docs/screenshots/benchmark-lab.png) | ![Analytics Learning Curve](docs/screenshots/analytics-learning-curve.png) |

| Mobile Arena Gallery (375×812) | Mobile Landing (375×812) |
|---|---|
| ![Mobile Arena v2](docs/screenshots/mobile-arena-v2.png) | ![Mobile Landing](docs/screenshots/mobile-landing.png) |

---

## Quick Start (Windows PowerShell — No Docker)

```powershell
# 1. Backend (FastAPI + SQLite)
cd backend
uv venv .venv --python 3.11
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
Copy-Item .env.example .env
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# 2. Frontend (Next.js 15)
cd frontend
npm install --legacy-peer-deps
Copy-Item .env.example .env.local
npm run dev
```

### Tests & Benchmarks
```powershell
cd backend
.venv\Scripts\ruff.exe check app tests
.venv\Scripts\pytest.exe -v
.venv\Scripts\python.exe scripts/run_initial_experiments.py
.venv\Scripts\python.exe scripts/run_v2_experiments.py

cd ..\frontend
npm run typecheck && npm run lint && npm test && npm run build
```

---

## Security, Persistence & Limitations

- **Signed Snapshot v2 Envelopes:** Active games include HMAC-SHA256 tokens (`v=2`, `game`, `sid`, `iat`, `exp`, legal move replay). See [`docs/persistence.md`](docs/persistence.md) for what survives cold starts vs durable PostgreSQL.
- **Bounded Serverless Budgets:** Inline Othello & 2048 benchmarks on Vercel Python are capped at `24` matches/episodes per request.
- **Optional LLM Adapter:** Disabled by default (`LLM_PROVIDER=disabled`); zero paid API calls occur in public demos.
- See [`SECURITY.md`](SECURITY.md) for full controls.

## Documentation Index
- **Product (`product/`):** [PRD](product/PRD.md) · [PRD v2](product/PRD-v2.md) · [Personas](product/personas.md) · [User Journey](product/user-journey.md) · [Competitor Analysis](product/competitor-analysis.md) · [Roadmap](product/roadmap.md) · [Prioritization](product/prioritization.md) · [Metrics](product/metrics.md) · [Experiment Plan](product/experiment-plan.md) · [Case Study](product/case-study.md) · [Pilot Plan](product/pilot-plan.md)
- **Engineering (`docs/`):** [Architecture](docs/architecture.md) · [Algorithms](docs/algorithms.md) · [Evaluation](docs/evaluation.md) · [Persistence](docs/persistence.md) · [Graphics](docs/graphics.md) · [Deployment](docs/deployment.md) · [Security](docs/security.md) · [SDLC](docs/sdlc.md) · [Sokoban Roadmap](docs/sokoban-roadmap.md)

## Author
**Gunjan Jain** — Generative AI Developer · AI Engineer · Technical Product Manager  
GitHub: [https://github.com/Gunjannnn30](https://github.com/Gunjannnn30)
