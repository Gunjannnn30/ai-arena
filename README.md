# AI Arena — Game Intelligence & Agent Benchmarking Platform

> **Explore how AI agents think and play** through playable Connect Four and GridWorld environments, transparent search & Q-learning telemetry, procedural Three.js 3D boards with accessible 2D fallbacks, and reproducible benchmarks.

Built by **Gunjan Jain** ([@Gunjannnn30](https://github.com/Gunjannnn30)) · Zero Docker required · Zero paid API keys required.

<!-- LIVE_BADGES_START -->
[![Backend CI](https://github.com/Gunjannnn30/ai-arena/actions/workflows/backend.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/backend.yml)
[![Frontend CI](https://github.com/Gunjannnn30/ai-arena/actions/workflows/frontend.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/frontend.yml)
[![E2E Playwright](https://github.com/Gunjannnn30/ai-arena/actions/workflows/e2e.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6D5EF9.svg)](LICENSE)
<!-- LIVE_BADGES_END -->

<!-- LIVE_LINKS_START -->
- **Live Frontend (Vercel):** [https://ai-arena-web-one.vercel.app](https://ai-arena-web-one.vercel.app)
- **Backend API (Vercel Python):** [https://ai-arena-api.vercel.app](https://ai-arena-api.vercel.app)
- **Health Endpoint:** [https://ai-arena-api.vercel.app/health](https://ai-arena-api.vercel.app/health)
- **Readiness Endpoint:** [https://ai-arena-api.vercel.app/ready](https://ai-arena-api.vercel.app/ready)
- **Swagger OpenAPI Docs:** [https://ai-arena-api.vercel.app/docs](https://ai-arena-api.vercel.app/docs)
<!-- LIVE_LINKS_END -->

---

## Why AI Arena?

Across my existing portfolio — [AgentOps Desk AI](https://github.com/Gunjannnn30/agentops-desk-ai) (HITL support agents), [ProductSignal AI](https://github.com/Gunjannnn30/ProductSignal-AI) (feedback-to-PRD), [TheAgent Corporate](https://github.com/Gunjannnn30/TheAgent-corporate) (3D multi-agent office), [Hybrid RAG](https://github.com/Gunjannnn30/RAG-Pipeline-Hybrid-Search), [Fieldnote](https://github.com/Gunjannnn30/fieldnote), and [SentinelAI](https://github.com/Gunjannnn30/sentinelai) — I focused on LLM applications, RAG, governance, and workflow orchestration.

**AI Arena** adds a distinct set of fundamentals:
- **Adversarial search:** Minimax & Alpha-Beta pruning with exact node-count and branch-cutoff verification
- **Pathfinding planners:** BFS vs. hazard-aware Manhattan A* search
- **Reinforcement learning:** Offline CPU-trained tabular Q-learning with SHA-256 artifact verification and strictly separated held-out evaluation maps
- **Reproducible benchmarking:** Position-alternated seeded batches, 95% Wilson confidence intervals, latency percentiles, and CSV/JSON/Markdown exports
- **Product craft:** Procedural PBR 3D Connect Four cabinet + isometric 3D GridWorld, CVD-safe piece emblems, accessible 2D fallbacks, and complete PM documentation (`product/`)

---

## Architecture

```mermaid
flowchart LR
  User["Browser (Desktop & Mobile)"] --> Vercel["Next.js 15 + React Three Fiber (Vercel)"]
  Vercel --> Proxy["Same-Origin Proxy (/api/proxy/*)"]
  Proxy --> FastAPI["FastAPI Backend (Native Python)"]
  FastAPI --> C4["Connect Four Engine"]
  FastAPI --> GW["GridWorld Engine (5×5 / 8×8 / 12×12)"]
  FastAPI --> Agents["Shared Agent Interface (9 Agents)"]
  FastAPI --> Bench["Bounded Benchmark Runner"]
  FastAPI --> DB["PostgreSQL / SQLite (Alembic)"]
  CLI["Offline Q-Learning CLI"] --> Art["qtable_8x8_v1.json (SHA-256)"]
  Art --> FastAPI
```

---

## Measured Benchmark Results

All numbers below were generated directly by `backend/scripts/run_initial_experiments.py` and the offline CLI (`python -m app.learning.cli train`) — **never hardcoded**. Full JSON reports live in [`experiments/reports/`](experiments/reports/).

### Minimax vs. Alpha-Beta Pruning (Identical Center-First Move Ordering)

| Position | Depth | Score Match | Minimax Nodes | Alpha-Beta Nodes | Pruned Branches | Node Reduction | Minimax ms | Alpha-Beta ms |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|
| `empty_board` | 3 | ✅ (`15.0`) | 399 | 81 | 66 | **79.7%** | 19.63 | 4.09 |
| `empty_board` | 4 | ✅ (`-3.5`) | 2,800 | 229 | 429 | **91.8%** | 132.72 | 8.92 |
| `mid_opening_3ply` | 3 | ✅ (`6.5`) | 399 | 164 | 60 | **58.9%** | 20.20 | 8.96 |
| `mid_opening_3ply` | 4 | ✅ (`-46.5`) | 2,799 | 709 | 557 | **74.7%** | 140.54 | 33.03 |
| `tactical_6ply` | 3 | ✅ (`-100.0`) | 385 | 137 | 66 | **64.4%** | 21.27 | 6.82 |
| `tactical_6ply` | 4 | ✅ (`-124.0`) | 2,687 | 429 | 508 | **84.0%** | 123.62 | 18.18 |

### Tabular Q-Learning (`qtable-8x8-v1`, Seed `2027`, 800 Episodes)

- **Artifact Checksum (SHA-256):** `acd22fee1ac9098298692dec16fdadf6c2b03400ef4d9aab53560f37b801a22f`
- **Training Map Evaluation:** Solved in **14 steps**, reward **11.44**
- **Convergence (≥90% success):** Episode **200**
- **States Learned:** **53**
- **Held-Out Unseen Maps (3 shifted/hazard layouts):** **66.7% success (2/3)**, mean steps `73.33`, mean reward `-2.53`

> *Why publish a 66.7% held-out score?* Because honest ML engineering surfaces real generalization boundaries. Tabular Q-learning memorizes state-action values for a fixed transition graph; when obstacles shift, informed planners (BFS / A*) adapt instantly while tabular RL degrades.

---

## Screenshots

| Landing Page (3D Connect Four Preview) | Connect Four Studio (3D Cabinet) |
|---|---|
| ![AI Arena Landing Page](docs/screenshots/landing-desktop.png) | ![Connect Four 3D Board](docs/screenshots/connect-four-3d.png) |

| Connect Four 2D + Explain Agent Telemetry | GridWorld Comparison (2D) |
|---|---|
| ![Connect Four 2D and Explain Agent](docs/screenshots/connect-four-explain.png) | ![GridWorld 2D Comparison](docs/screenshots/gridworld-compare.png) |

| GridWorld Isometric 3D | Benchmark Experiment Lab |
|---|---|
| ![GridWorld 3D Isometric](docs/screenshots/gridworld-3d.png) | ![Benchmark Lab Results](docs/screenshots/benchmark-lab.png) |

| Tabular Q-Learning Curve & Held-Out Eval | Mobile Responsive Layout (375×812) |
|---|---|
| ![Analytics Learning Curve](docs/screenshots/analytics-learning-curve.png) | ![Mobile Landing](docs/screenshots/mobile-landing.png) |

---

## Quick Start (Windows PowerShell — No Docker)

**Prerequisites:** Python `3.11+`, Node.js `20+` (or `22`/`24`), optional [`uv`](https://docs.astral.sh/uv/).

### 1. Backend (FastAPI + SQLite)
```powershell
cd backend
uv venv .venv --python 3.11
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
Copy-Item .env.example .env
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend (Next.js 15 + Three.js)
```powershell
cd frontend
npm install --legacy-peer-deps
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Swagger API docs live at `http://127.0.0.1:8000/docs`.

### 3. Reproducible Q-Learning CLI
```powershell
cd backend
.venv\Scripts\python.exe -m app.learning.cli train --episodes 800 --seed 2027 --output artifacts/qtable_8x8_v1.json
.venv\Scripts\python.exe -m app.learning.cli evaluate --artifact artifacts/qtable_8x8_v1.json
.venv\Scripts\python.exe -m app.learning.cli compare --artifact artifacts/qtable_8x8_v1.json
```

### 4. Tests & Checks
```powershell
# Backend
cd backend
.venv\Scripts\ruff.exe check app tests
.venv\Scripts\pytest.exe -v

# Frontend
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Documentation Index

- **Product Docs (`product/`):** [PRD](product/PRD.md) · [Personas](product/personas.md) · [User Journey](product/user-journey.md) · [Competitor Analysis](product/competitor-analysis.md) · [Roadmap](product/roadmap.md) · [Prioritization (RICE)](product/prioritization.md) · [Metrics](product/metrics.md) · [Experiment Plan](product/experiment-plan.md) · [Case Study](product/case-study.md) · [Pilot Plan](product/pilot-plan.md)
- **Engineering Docs (`docs/`):** [Architecture](docs/architecture.md) · [Algorithms](docs/algorithms.md) · [Evaluation](docs/evaluation.md) · [Graphics](docs/graphics.md) · [Deployment](docs/deployment.md) · [Security](docs/security.md) · [SDLC](docs/sdlc.md) · [ADRs](docs/adr/)

---

## Two-Minute Recruiter Demo Script

1. **Landing Page (`/`):** Drag the 3D perforated Connect Four studio board and drop a disc; note instant load with zero API keys.
2. **Connect Four (`/connect-four`):** Drop a piece in column 4 (or press key `4`), watch Alpha-Beta respond, open **Explain Agent**, and switch between **List** and **Tree** view to inspect exact expanded and pruned nodes. Click **Replay** to step through move history.
3. **GridWorld (`/gridworld`):** Click **Compare All** to contrast BFS and A* (known-map planners) against Tabular Q-learning (offline interaction-only RL). Click a visited cell after running Q-learning to inspect `Q(s, a)` values.
4. **Benchmark Lab (`/benchmarks`):** Open a baseline run (`Alpha-Beta vs Minimax`), inspect 95% Wilson CIs and P95 latency, or run a Quick (20-match) batch and export **Markdown / CSV / JSON**.
5. **Analytics (`/analytics`):** Review the real 800-episode Q-learning reward curve, SHA-256 checksum, held-out map table, and separated product telemetry.

---

## Author

**Gunjan Jain** — Generative AI Developer · AI Engineer · Technical Product Manager  
GitHub: [https://github.com/Gunjannnn30](https://github.com/Gunjannnn30)
