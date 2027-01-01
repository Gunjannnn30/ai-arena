<div align="center">

# AI Arena v2

**Game Intelligence & Agent Benchmarking Platform**

*Explore how AI agents think and play across four interactive games — Connect Four, GridWorld, Othello / Reversi, and 2048 — with procedural 3D studio boards, transparent decision trees, offline-trained tabular Q-learning, Monte Carlo Tree Search, Expectimax, and reproducible statistical benchmarks.*

**Zero Docker required · Zero paid API keys required · Open straight in your browser.**

[![Live Frontend](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://ai-arena-web-one.vercel.app)
[![Backend API](https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://ai-arena-api.vercel.app/docs)
[![Backend CI](https://github.com/Gunjannnn30/ai-arena/actions/workflows/backend.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/backend.yml)
[![Frontend CI](https://github.com/Gunjannnn30/ai-arena/actions/workflows/frontend.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/frontend.yml)
[![E2E Playwright](https://github.com/Gunjannnn30/ai-arena/actions/workflows/e2e.yml/badge.svg)](https://github.com/Gunjannnn30/ai-arena/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6D5EF9.svg)](LICENSE)

[**Live Demo**](https://ai-arena-web-one.vercel.app) · [**4-Game Gallery**](https://ai-arena-web-one.vercel.app/arena) · [**Othello (MCTS)**](https://ai-arena-web-one.vercel.app/othello) · [**2048 (Expectimax)**](https://ai-arena-web-one.vercel.app/2048) · [**Live API Docs**](https://ai-arena-api.vercel.app/docs) · [**Health Check**](https://ai-arena-api.vercel.app/health)

</div>

---

## Table of Contents

1. [Why I Made This Project](#why-i-made-this-project)
2. [Live Links](#live-links)
3. [Live Screenshots](#live-screenshots)
4. [Four Games · Four AI Paradigms](#four-games--four-ai-paradigms)
5. [System Architecture](#system-architecture)
6. [Under-the-Hood Micro-Explanations](#under-the-hood-micro-explanations)
7. [Tech Stack — Exhaustive Deep Dive](#tech-stack--exhaustive-deep-dive)
8. [Technical Glossary & Definitions](#technical-glossary--definitions)
9. [Measured Benchmark Results](#measured-benchmark-results)
10. [Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
11. [Windows PowerShell Local Setup (No Docker)](#windows-powershell-local-setup-no-docker)
12. [API Endpoints & Security Controls](#api-endpoints--security-controls)
13. [Known Limitations & Persistence Matrix](#known-limitations--persistence-matrix)
14. [Documentation Index](#documentation-index)
15. [Two-Minute Recruiter Demo Script](#two-minute-recruiter-demo-script)
16. [Future Roadmap (Sokoban)](#future-roadmap-sokoban)
17. [Author & Skills](#author--skills)

---

## Why I Made This Project

Across my existing portfolio, I had already built production projects covering LLM applications, RAG, multimodal retrieval, workflow agents, governance, product analytics, and a 3D corporate office:

- [**AgentOps Desk AI**](https://github.com/Gunjannnn30/agentops-desk-ai) — LangGraph refund support agent with versioned policy citations and human-in-the-loop approvals
- [**ProductSignal AI**](https://github.com/Gunjannnn30/ProductSignal-AI) — Customer feedback → semantic themes → RICE priorities → versioned PRDs
- [**TheAgent Corporate**](https://github.com/Gunjannnn30/TheAgent-corporate) — Architectural 3D corporate headquarters for multi-agent orchestration
- [**Hybrid RAG Pipeline**](https://github.com/Gunjannnn30/RAG-Pipeline-Hybrid-Search) — Dense + BM25 retrieval fused with RRF, cross-encoder reranking, and citation refusal gates
- [**Fieldnote**](https://github.com/Gunjannnn30/fieldnote) — Multimodal HVAC retrieval with in-browser object detection
- [**SentinelAI**](https://github.com/Gunjannnn30/sentinelai) — AI governance, masking, fail-closed routing, and tamper-evident audit logs

I noticed one **foundational gap** in my portfolio: **classical search, reinforcement learning, stochastic planning, and statistically rigorous agent benchmarking** — without relying on an LLM wrapper.

So I built **AI Arena v2** around three engineering principles:
1. **Transparency over black boxes:** Every agent exposes *actual* telemetry produced during its decision — nodes expanded, branches pruned, MCTS rollout visits, Expectimax chance nodes, or learned Q-values. Nothing is fabricated or "explained" by an LLM after the fact.
2. **Honesty over cherry-picking:** Tabular Q-learning is trained offline with a SHA-256 checksummed artifact and evaluated on **strictly held-out unseen maps**, openly reporting **66.7% (2/3)** success instead of hiding failure modes. MCTS rollouts are labeled as uniform random estimators, *not* trained RL.
3. **Accessibility & zero-friction demos:** Visitors never need Docker, Python, or a paid API key. Every game works in keyboard-navigable 2D *and* procedural WebGL 3D (where 3D adds spatial insight).

---

## Live Links

| Surface | URL | Purpose |
|---|---|---|
| **Landing Page** | [https://ai-arena-web-one.vercel.app](https://ai-arena-web-one.vercel.app) | Hero with interactive 3D Connect Four preview & live measured benchmark cards |
| **Game Arena Gallery** | [https://ai-arena-web-one.vercel.app/arena](https://ai-arena-web-one.vercel.app/arena) | Lightweight 4-game gallery with paradigm filtering |
| **Connect Four Studio** | [https://ai-arena-web-one.vercel.app/connect-four](https://ai-arena-web-one.vercel.app/connect-four) | Minimax vs Alpha-Beta pruning, 3D cabinet + 2D grid, replay, tree/list inspector |
| **GridWorld Lab** | [https://ai-arena-web-one.vercel.app/gridworld](https://ai-arena-web-one.vercel.app/gridworld) | 5×5 / 8×8 / 12×12 map editor, BFS/A* vs offline Q-learning, Q-value cell inspector |
| **Othello / Reversi** | [https://ai-arena-web-one.vercel.app/othello](https://ai-arena-web-one.vercel.app/othello) | 8×8 3D felt strategy board + 2D, 8-dir captures, forced passes, MCTS (UCT) |
| **2048 Studio** | [https://ai-arena-web-one.vercel.app/2048](https://ai-arena-web-one.vercel.app/2048) | Accessible CSS tile board, Expectimax chance-node search, AI autoplay & replay |
| **Agent Lab** | [https://ai-arena-web-one.vercel.app/agents](https://ai-arena-web-one.vercel.app/agents) | Registry of all **18 agents** with observation access, strengths, and limitations |
| **Benchmark Lab v2** | [https://ai-arena-web-one.vercel.app/benchmarks](https://ai-arena-web-one.vercel.app/benchmarks) | Seeded experiment runner across all 4 games with Wilson 95% CIs & exports |
| **Analytics** | [https://ai-arena-web-one.vercel.app/analytics](https://ai-arena-web-one.vercel.app/analytics) | Q-learning reward curve, held-out eval table, Othello/2048 metrics, product telemetry |
| **Backend API Root** | [https://ai-arena-api.vercel.app](https://ai-arena-api.vercel.app) | FastAPI Python 3.12 serverless backend |
| **Health / Ready** | [`/health`](https://ai-arena-api.vercel.app/health) · [`/ready`](https://ai-arena-api.vercel.app/ready) | Liveness & database readiness checks |
| **Swagger OpenAPI Docs** | [https://ai-arena-api.vercel.app/docs](https://ai-arena-api.vercel.app/docs) | Interactive schema explorer for every REST endpoint |

---

## Live Screenshots

All screenshots below are **real captures** from the running AI Arena v2 application (no mockups, no stock art).

| Landing Page (Live 3D Preview) | Game Arena v2 Gallery (4 Games) |
|---|---|
| ![AI Arena Landing Page](docs/screenshots/landing-desktop.png) | ![Game Arena v2 Gallery](docs/screenshots/arena-gallery-v2.png) |

| Agent Lab (18 Registered Agents) | Benchmark Experiment Lab v2 |
|---|---|
| ![Agent Lab](docs/screenshots/agent-lab.png) | ![Benchmark Lab Results](docs/screenshots/benchmark-lab.png) |

| Othello 3D Strategy Board | Othello 2D + MCTS Explain Agent |
|---|---|
| ![Othello 3D Board](docs/screenshots/othello-3d.png) | ![Othello MCTS Explain](docs/screenshots/othello-mcts-explain.png) |

| 2048 Studio + Expectimax Telemetry | Connect Four 3D Perforated Cabinet |
|---|---|
| ![2048 Expectimax](docs/screenshots/game2048-expectimax.png) | ![Connect Four 3D Board](docs/screenshots/connect-four-3d.png) |

| Connect Four 2D + Explain Agent | GridWorld Isometric 3D |
|---|---|
| ![Connect Four 2D Explain](docs/screenshots/connect-four-explain.png) | ![GridWorld Isometric 3D](docs/screenshots/gridworld-3d.png) |

| GridWorld 2D Comparison | Tabular Q-Learning Learning Curve |
|---|---|
| ![GridWorld 2D Comparison](docs/screenshots/gridworld-compare.png) | ![Analytics Learning Curve](docs/screenshots/analytics-learning-curve.png) |

| Mobile Arena Gallery (375×812) | Mobile Landing (375×812) |
|---|---|
| ![Mobile Arena Gallery](docs/screenshots/mobile-arena-v2.png) | ![Mobile Landing](docs/screenshots/mobile-landing.png) |

---

## Four Games · Four AI Paradigms

Each game demonstrates a **fundamentally different** decision-making model:

| Game | Type of Problem | AI Paradigm | Agents Implemented | Observation Access | Graphics Modes |
|---|---|---|---|---|---|
| **Connect Four** (6×7) | Deterministic, 2-player, perfect-information, zero-sum | **Adversarial Tree Search** | `c4_random`, `c4_heuristic`, `c4_minimax`, `c4_alphabeta`, `c4_llm` *(optional, disabled by default)* | Full board (`full_board`); prompt text for LLM (`prompt_state`) | Procedural 3D perforated cabinet + 2D CVD-safe grid |
| **GridWorld** (5×5 / 8×8 / 12×12) | Single-agent sequential navigation with rewards & hazards | **Pathfinding vs Model-Free RL** | `gw_random`, `gw_bfs`, `gw_astar`, `gw_qlearning` | Planners see full map (`known_map`); Random & Q-learning act via interaction (`interaction_only`) | 2D interactive editor + Isometric 3D raised tiles |
| **Othello / Reversi** (8×8) | Territory control, high branching factor, forced passes | **Monte Carlo Tree Search** | `oth_random`, `oth_greedy`, `oth_heuristic`, `oth_alphabeta`, `oth_mcts` | Full board (`full_board`) | 3D emerald-teal felt cabinet + 2D grid with `+flips` hints |
| **2048** (4×4) | Single-player **stochastic** merging puzzle (random tile spawns) | **Expectimax (Decision + Chance Nodes)** | `g2048_random`, `g2048_greedy`, `g2048_heuristic`, `g2048_expectimax` | Full board (`full_board`) + known spawn probabilities (`p(2)=0.9`, `p(4)=0.1`) | Accessible CSS Grid (zero WebGL needed) |

*Note on Color-Vision Deficiency (CVD) Accessibility:* Neither Connect Four nor Othello relies on color alone — Player 1 discs carry a raised **hollow ring emblem**, and Player 2 discs carry a raised **rotated diamond emblem**, distinguishable even in grayscale.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (Desktop · Tablet · Mobile)"]
    UI["Next.js 15 App Router + React 19"]
    R3F["Lazy-Loaded Three.js / R3F 3D Scenes"]
    A11Y["2D Accessible Boards + Recharts"]
  end

  subgraph Edge["Vercel Next.js Server"]
    Proxy["Same-Origin Proxy (/api/proxy/*)"]
  end

  subgraph API["FastAPI Backend (Vercel Python 3.12 / Render)"]
    Sec["Security Middleware (Rate Limit, Body Cap, CSRF, Headers)"]
    Engines["Pure Game Engines (C4, GridWorld, Othello, 2048)"]
    Agents["18-Agent Registry (Minimax, α-β, BFS, A*, Q-Learning, MCTS, Expectimax)"]
    Bench["Bounded Benchmark Runner + Wilson 95% CI + CSV/JSON/MD Export"]
    Snap["HMAC-SHA256 v2 Signed Snapshot Verifier"]
  end

  subgraph Data["Persistence & Offline Artifacts"]
    DB["PostgreSQL (prod) / SQLite (local or /tmp serverless)"]
    QArt["qtable_8x8_v1.json (SHA-256 checksummed)"]
  end

  UI --> Proxy
  R3F -. "lazy chunk, ssr:false" .-> UI
  A11Y --> UI
  Proxy -- "Forwards Cookie, X-CSRF-Token, X-Game-Token" --> Sec
  Sec --> Engines
  Sec --> Agents
  Sec --> Bench
  Sec --> Snap
  Bench --> DB
  Engines --> DB
  QArt --> Agents
```

### Repository Structure
```text
ai-arena/
├── frontend/
│   ├── app/
│   │   ├── page.tsx                        # Landing page with interactive 3D Connect Four preview
│   │   ├── globals.css                     # Semantic design tokens (dark + light themes)
│   │   ├── api/proxy/[...path]/route.ts    # Same-origin server-side API proxy
│   │   └── (lab)/                          # Authenticated/lab shell routes
│   │       ├── overview/page.tsx           # KPI strip & recent runs
│   │       ├── arena/page.tsx              # 4-game visual gallery with paradigm filters
│   │       ├── connect-four/page.tsx       # Connect Four studio (2D/3D, replay, explain)
│   │       ├── gridworld/page.tsx          # GridWorld editor, Compare All, Q-value inspector
│   │       ├── othello/page.tsx            # Othello studio (3D felt board, MCTS root visits)
│   │       ├── 2048/page.tsx               # 2048 studio (Expectimax, autoplay, swipe/keys)
│   │       ├── agents/page.tsx             # Agent Lab catalog (18 agents)
│   │       ├── benchmarks/page.tsx         # Benchmark Lab v2 (all 4 games + exports)
│   │       ├── history/page.tsx            # Filterable experiment history table
│   │       ├── analytics/page.tsx          # Learning curves, tile dists, product telemetry
│   │       ├── docs/page.tsx               # In-app documentation hub
│   │       └── settings/page.tsx           # Theme, default 2D/3D mode, reduced motion
│   ├── components/
│   │   ├── ui/primitives.tsx               # BrandMark, Button, Badge, Card, StatCard
│   │   ├── layout/                         # AppProviders (theme/gfx prefs), LabShell
│   │   ├── games/                          # ConnectFour2D, GridWorld2D, Othello2D, Game2048Board, ExplainAgentPanel
│   │   └── graphics/                       # ConnectFour3D, GridWorld3D, Othello3D, HeroShowcase
│   ├── lib/                                # api.ts, types.ts, formatters.ts, connect-four-local.ts
│   ├── scripts/                            # Playwright screenshot capture scripts
│   └── tests/                              # Vitest unit tests + Playwright E2E suite
├── backend/
│   ├── app/
│   │   ├── games/                          # Pure engines (connect_four, gridworld, othello, game2048)
│   │   ├── agents/                         # base.py, registry.py, llm_agent.py, mcts/, expectimax/
│   │   ├── learning/                       # Offline tabular Q-learning trainer & CLI
│   │   ├── benchmarks/                     # runner.py (Wilson CI, alternation), reports.py (CSV/JSON/MD)
│   │   ├── api/                            # health, agents, games, othello, game2048, gridworld, benchmarks, analytics
│   │   ├── models/entities.py              # 10 normalized SQLAlchemy tables
│   │   ├── schemas/api_schemas.py          # Strict Pydantic v2 validation schemas
│   │   ├── security/middleware.py          # Security headers, 256KB cap, rate limit, double-submit CSRF
│   │   └── services/                       # session.py, snapshot.py (HMAC v2), seed.py
│   ├── api/index.py                        # Vercel Python 3.12 entrypoint
│   ├── artifacts/qtable_8x8_v1.json        # Real offline-trained Q-table + SHA-256 checksum
│   ├── migrations/                         # Alembic schema migrations
│   ├── scripts/                            # Reproducible benchmark scripts
│   └── tests/                              # 42 pytest unit + integration + security tests
├── experiments/
│   ├── configs/                            # Exact training configs
│   └── reports/                            # Saved JSON benchmark outputs (never hardcoded)
├── product/                                # 11 PM docs (PRDs, personas, RICE, case study, pilot plan)
├── docs/                                   # Architecture, algorithms, persistence, Sokoban roadmap, ADRs, screenshots
└── .github/workflows/                      # Backend CI, Frontend CI, E2E Playwright CI
```

---

## Under-the-Hood Micro-Explanations

These are the exact implementation details that make the algorithms fair, honest, and reproducible:

1. **Identical Move Ordering for Connect Four Pruning Benchmarks:**
   Both `MinimaxConnectFourAgent` and `AlphaBetaConnectFourAgent` call the exact same `ordered_columns(legal, center_first=True)` helper and the exact same `evaluate_board` window scorer (`+1000` four-in-a-row, `+25` three-with-empty, `+6` two-with-two-empty, `-45` opponent three-threat, `+4.5` per center disc). That guarantees every node reduction (`58.9%–91.8%`) is caused *purely* by alpha-beta cutoffs — and unit tests assert `ab.heuristic_score == mm.heuristic_score`.

2. **Connect Four Window & Threat Scoring + Faster-Win Tie-Break:**
   Terminal wins add `+remaining` depth bonus (`-remaining` for losses) so agents prefer winning in 1 move over winning in 3, and delay unavoidable losses as long as possible.

3. **GridWorld Observation Separation (Planning vs. RL):**
   - **BFS** uses a FIFO queue (`collections.deque`) and explores unweighted hop rings — guaranteed shortest hop count, but blind to `-5` hazard penalties.
   - **A*** uses a min-heap (`heapq`) prioritizing `f(n) = g(n) + h(n)` where `h(n)` is the Manhattan distance `|r1 - r2| + |c1 - c2|`, optionally adding `|hazard_penalty|` to edge cost `g`.
   - **Tabular Q-Learning** has *zero* access to the map layout at inference time. It looks up `Q[f"{r},{c}"][action]` from the offline-trained artifact (`qtable_8x8_v1.json`). During training it updated via:
     ```text
     Q(s, a) ← Q(s, a) + α · [r + γ · max_a' Q(s', a') − Q(s, a)]
     ```
     with `α = 0.2`, `γ = 0.96`, `ε: 1.0 → 0.05` (decay `0.994`), seed `2027`, and `800` episodes.

4. **Othello 8-Direction Captures, Forced Passes & Strategic Evaluation:**
   `get_flips(r, c, player)` walks all 8 compass vectors and records opponent runs only if bracketed by another disc of `player`. After placing a disc, turn logic checks opponent legal moves first; if none exist *but* the current player can still move, a forced `"PASS"` event is recorded in `move_history` and the current player moves again. If *neither* player has a move, the game terminates by disc count (`draw` at 32–32).
   The strategic heuristic blends **corner occupancy** (`+90`), an **8×8 positional weight matrix** (penalizing X/C-squares adjacent to empty corners), **normalized mobility difference**, **frontier disc penalty** (fewer discs adjacent to empty squares keeps opponents constrained), and **late-game disc parity** (weighted higher after 44+ discs).

5. **Othello MCTS (UCT) Perspective Alignment:**
   Every node stores `acting_player` (whose turn it is *at* that node) and `total_value_for_parent` (cumulative reward from its **parent's** perspective: `+1` win, `0` draw, `-1` loss). That eliminates the classic beginner bug where alternating turns or **forced passes** flip the sign of backpropagated scores! At the root, AI Arena uses the **robust child rule** (highest visit count `N`, breaking ties by mean value) and explicitly labels rollout values as random-rollout estimators on `[-1, +1]`, *not* calibrated win probabilities.

6. **2048 Single-Merge-Per-Tile Rule & Genuine Expectimax Chance Nodes:**
   `slide_and_merge_line` advances the index by `i += 2` immediately after a merge so `[2, 2, 2, 2]` becomes `[4, 4, 0, 0]` (`+8` score) — never `[8, 0, 0, 0]`. A new tile (`90%` value `2`, `10%` value `4`) spawns *only* when `board_after != board_before`, using a deterministic PRNG keyed to `(seed, move_count)`.
   `Expectimax2048Agent` alternates **decision nodes** (`max` over legal slides) with **chance nodes** (weighted average across empty cells × `{0.9 × V(spawn 2) + 0.1 × V(spawn 4)}`), accelerated with a board-tuple transposition cache. When empty cells exceed `max_chance_cells = 6`, it evaluates an evenly spaced deterministic subset, renormalizes weights to sum to `1.0`, and **explicitly sets `chance_sampling_applied: true`** in telemetry so approximations are never hidden.

7. **Wilson 95% Score Confidence Intervals:**
   Naive Wald intervals (`p ± 1.96√(p(1-p)/n)`) collapse to `[0%, 0%]` or `[100%, 100%]` when an agent wins 10/10 matches! AI Arena uses the **Wilson score interval**, giving mathematically honest uncertainty bounds (e.g., `10–0` → `100.0% [72.3%–100.0%]`).

8. **Preventing the Serverless Cookie Race (`4091cd3`):**
   On a cold browser visit, fire-and-forget `POST /api/v1/analytics/events` originally called `get_or_create_session`, which could race with `POST /api/v1/games` and overwrite a newly minted `ai_arena_sid` cookie before the player's first move. Switching analytics tracking to `get_optional_session` permanently fixed the race while keeping session isolation strict.

9. **HMAC-SHA256 v2 Signed Game Snapshots:**
   Because Vercel serverless containers have isolated `/tmp/ai_arena.db` files when no managed PostgreSQL `DATABASE_URL` is attached, every game response carries an `X-Game-Token` envelope containing `{ v: 2, game, sid, iat, exp, moves }`, signed with server-side `SESSION_SECRET`. On a container miss, the backend verifies the signature in constant time (`hmac.compare_digest`), checks schema version, game type, expiration (72h TTL), and `sid == current_session.token_hash`, and **legally replays every move through the rules engine** before rehydrating.

10. **Procedural 3D Graphics & CVD-Safe Geometry:**
    Zero external `.glb` models or image textures are downloaded. The Connect Four cabinet uses `THREE.Shape` with circular `THREE.Path` holes extruded via `THREE.ExtrudeGeometry` so discs sit inside real recessed openings. The Othello board builds a beveled cabinet over an emerald-teal felt playfield with two-tone discs that smoothly rotate `π` radians around the X-axis when flipped. All 3D canvases lazy-load via `next/dynamic(..., { ssr: false })`, cap pixel ratio at `dpr={[1, 1.5]}`, listen for `webglcontextlost`, respect `prefers-reduced-motion`, and pair with full keyboard-accessible 2D boards.

---

## Tech Stack — Exhaustive Deep Dive

### Frontend & UI
| Package | Version | Role in AI Arena | Why Chosen |
|---|---|---|---|
| **Next.js** | `^15.3.2` | App Router, SSR shell, static prerendering (16 routes), and same-origin API proxy (`/api/proxy/[...path]`) | Keeps backend URLs, secrets, and session cookies server-side and eliminates cross-origin cookie headaches |
| **React / React DOM** | `^19.1.0` | Component runtime & state hooks | Current stable match for Next.js 15 and React Three Fiber 9 |
| **TypeScript** | `^5.8.3` | Strict typing (`strict: true`, `noEmit`) across API contracts, game states, and UI props | Catches mismatched backend payload fields at compile time |
| **Tailwind CSS** | `^4.1.5` | Utility styling powered by CSS custom-property design tokens (`dark` + `light` themes) | Fast responsive layouts with WCAG-conscious dark/light variables |
| **Lucide React** | `^0.503.0` | Crisp, uniform 1.5px stroke icons across navigation, toolbars, and badges | Lightweight tree-shakable SVGs |
| **Recharts** | `^2.15.3` | Benchmark comparison bars, MCTS root visits, 2048 direction values, tile distributions, Q-learning reward curve, pruning area chart | Declarative responsive SVG charts paired with accessible HTML tables |
| **Zod** | `^3.24.3` | Client-side schema/runtime validation foundation | Complements server-side Pydantic v2 validation |
| **clsx / tailwind-merge** | `^2.1.1` / `^3.2.0` | Conditional class merging for primitives (`Button`, `Badge`, `Card`) | Clean, conflict-free variant composition |

### 3D Graphics
| Package | Version | Role in AI Arena | Why Chosen |
|---|---|---|---|
| **Three.js** | `^0.175.0` | Procedural PBR WebGL engine (`ExtrudeGeometry`, `RoundedBox`, `MeshPhysicalMaterial`, shadows) | Zero external asset weight; crisp physical board geometry |
| **@react-three/fiber** | `^9.1.2` | Declarative React renderer for Three.js with `useFrame` animation loops | Cleanly binds authoritative game state to 3D disc positions and flips |
| **@react-three/drei** | `^10.0.7` | `OrbitControls`, `ContactShadows`, `RoundedBox` helpers | Polished studio tabletop lighting & camera framing out of the box |

### Backend & Machine Learning
| Package | Version | Role in AI Arena | Why Chosen |
|---|---|---|---|
| **Python** | `3.11.9` local / `3.12` Vercel | Game engines, search algorithms, tabular RL trainer, API | Fast iteration, clean dataclasses, universal scientific ecosystem |
| **FastAPI** | `0.115.12` | Versioned REST API (`/api/v1/*`), OpenAPI/Swagger (`/docs`), lifespan hooks, CORS & middleware | Async-ready, automatic Pydantic validation, zero boilerplate |
| **Uvicorn** | `0.34.2` | ASGI server for local dev & Render/Railway native Python runtime | Fast, battle-tested production server |
| **Pydantic / pydantic-settings** | `2.11.4` / `2.9.1` | Strict input bounds validation (`depth`, `matches`, `simulations`, `direction`) and typed env config | Blocks malformed or abusive compute requests before game logic executes |
| **SQLAlchemy** | `2.0.40` | ORM managing 10 normalized tables with FKs, unique constraints, and indexes | Seamless swap between local SQLite and managed PostgreSQL |
| **Alembic** | `1.15.2` | Versioned database schema migrations (`backend/migrations/`) | Reproducible, reviewable schema evolution |
| **psycopg[binary]** | `3.2.6` | PostgreSQL v3 driver (used when `DATABASE_URL` points to Postgres) | Modern sync/async driver with zero local compile needed on Windows |
| **HTTPX** | `0.28.1` | Outbound HTTP client for optional OpenAI / Gemini adapter (disabled by default) | Clean timeouts and strict error handling |
| **python-dotenv** | `1.1.0` | Loads `.env` during local development without leaking secrets into Git | Safe local Windows configuration |

### Testing, Quality, CI/CD & Hosting
| Tool | Version / Tier | Role |
|---|---|---|
| **Pytest / pytest-asyncio** | `8.3.5` / `0.26.0` | 42 backend unit, algorithm, security, and API integration tests |
| **Ruff** | `0.11.8` | Ultra-fast Python linter (`E`, `F`, `I`, `UP`, `B`, `SIM` rules) |
| **Vitest** | `3.1.2` | Frontend unit tests for pure game helpers & metric formatters |
| **Playwright** | `1.52.0` | 7 end-to-end browser tests + live production screenshot automation |
| **ESLint** | `9.25.1` (`eslint-config-next`) | Next.js & TypeScript linting (0 warnings, 0 errors) |
| **GitHub Actions** | 3 workflows | `Backend CI`, `Frontend CI`, `E2E Playwright` on every push/PR to `main` |
| **Vercel (Frontend + Python API)** | \$0 Hobby Tier | Hosts both `ai-arena-web` (Next.js) and `ai-arena-api` (Python 3.12 serverless) with zero Docker |
| **Render Blueprint (`render.yaml`)** | Included (optional) | Ready for one-click Render native Python + free managed PostgreSQL deployment |

---

## Technical Glossary & Definitions

| Term | Plain-English Definition | Where Used in AI Arena |
|---|---|---|
| **Adversarial Search** | Planning moves assuming an opponent actively tries to minimize your score. | Connect Four & Othello (`Minimax`, `Alpha-Beta`) |
| **Ply** | One single half-move by *one* player (so depth 4 = 2 moves by each player). | Connect Four & Othello depth sliders |
| **Minimax** | Exhaustive recursive tree search where MAX picks the highest score and MIN picks the lowest. | `c4_minimax` baseline |
| **Alpha-Beta Pruning** | Optimization keeping lower bound `α` (best MAX can guarantee) and upper bound `β` (best MIN can guarantee); stops exploring any branch once `β ≤ α`. Returns the *exact* same score as Minimax with far fewer nodes. | `c4_alphabeta`, `oth_alphabeta` |
| **Pruning Ratio** | `nodes_pruned / (nodes_expanded + nodes_pruned)` — measures how much of the tree was skipped. | Benchmark Lab & Analytics |
| **Move Ordering** | Sorting candidate moves (e.g., center-first or positional weights) before searching so cutoffs happen earlier. | `ordered_columns()` (shared identically by Minimax & α-β) |
| **Static Evaluation / Heuristic** | A hand-crafted formula estimating how good a non-terminal board is without searching further. | Connect Four windows, Othello weights, 2048 snake gradient |
| **Admissible Heuristic** | A pathfinding estimate `h(n)` that *never overestimates* the true remaining cost to the goal, guaranteeing A* finds optimal paths. | GridWorld Manhattan distance `|Δr| + |Δc|` |
| **BFS (Breadth-First Search)** | Uninformed graph search exploring states ring-by-ring; optimal for unweighted shortest hop count. | `gw_bfs` planner |
| **A\* Search** | Informed graph search expanding the node with lowest `f(n) = g(n) + h(n)` (actual cost so far + heuristic estimate). | `gw_astar` planner |
| **Tabular Q-Learning** | Model-free reinforcement learning storing an expected future reward table `Q(s, a)` for every `(state, action)` pair, updated from trial-and-error experience. | `gw_qlearning`, `qtable_8x8_v1.json` |
| **TD Target (Bellman Update)** | `r + γ · max_a' Q(s', a')` — immediate reward plus discounted best estimate of the next state. | `train_tabular_q_learning` |
| **Discount Factor (`γ`)** | Number in `[0, 1]` controlling how strongly the agent values future rewards relative to immediate ones (`0.96` here). | Q-learning CLI config |
| **Epsilon-Greedy (`ε`)** | Policy that picks a random exploratory action with probability `ε` and the highest-Q greedy action with probability `1 − ε`. | Training schedule `1.0 → 0.05` & GridWorld eval slider |
| **Held-Out Evaluation** | Testing a learned model on maps/data it **never saw during training** to measure true generalization instead of memorization. | 3 unseen 8×8 eval maps (`66.7%` success) |
| **MCTS (Monte Carlo Tree Search)** | Anytime search algorithm repeating 4 phases: **Selection**, **Expansion**, **Simulation** (rollout), and **Backpropagation**. | `oth_mcts` |
| **UCT (Upper Confidence Bound for Trees)** | Formula balancing exploitation and exploration when selecting tree children: `Q/N + c · √(ln(N_parent) / N)`. | `MCTSOthelloAgent` (`c = 1.414`) |
| **Rollout Estimator** | Empirical average outcome (`[-1, +1]`) of random simulated games from a node — high variance at low counts, *not* a guaranteed win probability. | Othello Explain Agent panel |
| **Mobility (Othello)** | Number of legal moves available; higher mobility limits the opponent's options and helps secure corners. | `evaluate_othello` |
| **Frontier Disc (Othello)** | A disc adjacent to at least one empty square; vulnerable to being flipped later. Fewer frontier discs is generally stronger. | `evaluate_othello` |
| **Expectimax** | Search tree alternating **MAX decision nodes** with **probability-weighted CHANCE nodes** (used when randomness, not an adversary, chooses the next state). | `g2048_expectimax` |
| **Chance Node** | A tree node computing `∑ P(outcome) · V(outcome)` over random events (`90%` spawn `2`, `10%` spawn `4`). | `Expectimax2048Agent._chance_value` |
| **Transposition Cache** | Memoization dictionary keyed by `(board_tuple, depth, is_decision)` so identical board positions reached via different paths aren't recomputed. | `_ExpectimaxBudget.cache` |
| **Wilson 95% Confidence Interval** | Binomial proportion interval that stays accurate even for small samples or 0%/100% win rates. | `wilson_ci_95()` in Benchmark Runner |
| **P50 / P95 Latency** | Median (50th percentile) and tail (95th percentile) decision times in milliseconds — reveals spikes hidden by averages. | Benchmark summaries |
| **Same-Origin Proxy** | Server route (`/api/proxy/*`) forwarding browser requests to the backend so cookies and secrets remain safely scoped. | `frontend/app/api/proxy/[...path]/route.ts` |
| **Double-Submit CSRF Protection** | Security pattern requiring a JS-readable cookie (`ai_arena_csrf`) to match a custom request header (`X-CSRF-Token`) on state-changing requests. | `SecurityMiddleware` |
| **HMAC-SHA256 Signed Snapshot** | Tamper-evident base64 JSON token signed with a server-only secret to verify integrity, ownership, game type, and expiration. | `backend/app/services/snapshot.py` |
| **CVD-Safe Design** | Visual encoding distinguishable by users with Color-Vision Deficiency via distinct shapes/emblems (Ring vs Diamond), not color alone. | Connect Four & Othello discs |
| **WebGL Context Loss** | GPU reset event when browsers reclaim video memory; handled gracefully with an instant fallback to accessible 2D boards. | `ConnectFour3D`, `GridWorld3D`, `Othello3D` |

---

## Measured Benchmark Results

Every figure below was produced directly by reproducible Python scripts saved in [`experiments/reports/`](experiments/reports/) — **never hardcoded**.

### 1. Connect Four — Minimax vs. Alpha-Beta (`search_pruning_report.json`)
*Identical center-first move ordering and static heuristic; single-threaded CPU.*

| Position | Depth | Score Match | Minimax Nodes | Alpha-Beta Nodes | Pruned | Reduction | Minimax ms | Alpha-Beta ms |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|
| `empty_board` | 3 | ✅ (`15.0`) | 399 | 81 | 66 | **79.7%** | 19.63 | 4.09 |
| `empty_board` | 4 | ✅ (`-3.5`) | 2,800 | 229 | 429 | **91.8%** | 132.72 | 8.92 |
| `mid_opening_3ply` | 3 | ✅ (`6.5`) | 399 | 164 | 60 | **58.9%** | 20.20 | 8.96 |
| `mid_opening_3ply` | 4 | ✅ (`-46.5`) | 2,799 | 709 | 557 | **74.7%** | 140.54 | 33.03 |
| `tactical_6ply` | 3 | ✅ (`-100.0`) | 385 | 137 | 66 | **64.4%** | 21.27 | 6.82 |
| `tactical_6ply` | 4 | ✅ (`-124.0`) | 2,687 | 429 | 508 | **84.0%** | 123.62 | 18.18 |

### 2. GridWorld — Tabular Q-Learning (`qlearning_8x8_report.json`)
*`qtable-8x8-v1`, Seed `2027`, 800 episodes, `α=0.2`, `γ=0.96`, `ε: 1.0 → 0.05`.*
- **SHA-256 Checksum:** `acd22fee1ac9098298692dec16fdadf6c2b03400ef4d9aab53560f37b801a22f`
- **Training Map Evaluation:** Solved in **14 steps**, reward **`11.44`** (converged ≥90% by episode **200**, **53** states learned)
- **Held-Out Unseen Maps (3 shifted/hazard layouts):** **66.7% success (2/3)**, mean steps `73.33`, mean reward `-2.53`

### 3. Othello / Reversi (`othello_v2_report.json`)
*Alternated Black/White first player from the standard 4-disc opening.*

| Matchup | n | Seed | Record (A–B–D) | Win Rate A (95% Wilson CI) | Mean ms (A / B) |
|---|---:|---:|:---:|---:|---:|
| Greedy vs Random | 10 | 5001 | 7–3–0 | **70.0%** `[39.7%–89.2%]` | 0.08 / 0.08 |
| Strategic Heuristic vs Greedy | 10 | 5002 | 10–0–0 | **100.0%** `[72.3%–100.0%]` | 2.51 / 0.09 |
| Alpha-Beta (`d=2`) vs Greedy | 6 | 5003 | 6–0–0 | **100.0%** `[61.0%–100.0%]` | 5.86 / 0.09 |
| MCTS (`80 sims`) vs Random | 6 | 5004 | 6–0–0 | **100.0%** `[61.0%–100.0%]` | 274.98 / 0.09 |
| MCTS (`80 sims`) vs Greedy | 6 | 5005 | 5–1–0 | **83.3%** `[43.7%–97.0%]` | 272.69 / 0.11 |

### 4. 2048 (`game2048_v2_report.json`)
*Paired seed base `7001`, spawn probabilities `p(2)=0.9`, `p(4)=0.1`.*

| Agent | Depth | Episodes | Mean Score | Median Score | Max Score | Peak Tile | Tile Distribution | Mean ms | Chance Nodes |
|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
| Random Legal Slide | 0 | 12 | 1,506.7 | 1,318.0 | 2,840 | 256 | `{64: 3, 128: 6, 256: 3}` | 0.04 | 0 |
| Greedy Score | 1 | 12 | 4,337.3 | 3,526.0 | 7,964 | 512 | `{128: 3, 256: 4, 512: 5}` | 0.07 | 0 |
| Corner Heuristic | 1 | 12 | 5,557.3 | 4,900.0 | 8,620 | 512 | `{256: 7, 512: 5}` | 0.12 | 0 |
| **Expectimax** | 2 | 6 | **10,419.3** | **10,388.0** | **10,600** | **1024** | `{1024: 6}` | 4.86 | **517,433** |

---

## Frequently Asked Questions (FAQ)

<details>
<summary><strong>1. Do I need Docker, GPUs, or paid API keys to run or explore AI Arena?</strong></summary>
No. Everything runs natively on CPU with ordinary package managers (<code>uv</code> / <code>pip</code> and <code>npm</code>) and SQLite locally. The optional LLM Connect Four agent defaults to <code>LLM_PROVIDER=disabled</code> so zero paid API calls occur.
</details>

<details>
<summary><strong>2. Is the Tabular Q-Learning agent actually doing Reinforcement Learning, or is it a disguised heuristic?</strong></summary>
It is real model-free tabular Q-learning trained purely from transition rewards with zero map access via <code>backend/app/learning/cli.py</code>. The saved Q-table artifact (<code>qtable_8x8_v1.json</code>) is verified by SHA-256 checksum, and you can click any cell in GridWorld after running it to inspect the exact learned <code>Q(s, a)</code> values for Up/Down/Left/Right.
</details>

<details>
<summary><strong>3. Why did Q-learning only score 66.7% on held-out GridWorld maps?</strong></summary>
Because tabular Q-learning learns values keyed strictly to coordinates <code>(r, c)</code> on the training obstacle layout. When walls shift on unseen evaluation maps, a memorized policy can walk into dead ends — whereas BFS and A* receive the full map upfront and adapt instantly. Publishing that honest gap is intentional ML engineering discipline.
</details>

<details>
<summary><strong>4. Is Othello MCTS trained Reinforcement Learning like AlphaZero?</strong></summary>
No — and the UI states that explicitly. AI Arena's <code>oth_mcts</code> implements genuine 4-phase UCT Monte Carlo Tree Search using <em>uniform random rollouts</em> (no neural network or policy training). Its displayed scores are empirical rollout means in <code>[-1, +1]</code>, not calibrated win probabilities.
</details>

<details>
<summary><strong>5. How is 2048 Expectimax different from Connect Four Minimax?</strong></summary>
Minimax assumes an intelligent adversary chooses the worst possible move against you. In 2048, the board spawns tiles <em>randomly</em> (90% <code>2</code>, 10% <code>4</code>). Expectimax replaces MIN nodes with <strong>chance nodes</strong> that compute probability-weighted expected values over spawns — nearly doubling the 1-ply heuristic's mean score (<code>10,419.3</code> vs <code>5,557.3</code>) and reaching <code>1024</code> in 6/6 benchmarked episodes.
</details>

<details>
<summary><strong>6. Does Expectimax evaluate every empty cell on every chance node?</strong></summary>
When 6 or fewer cells are empty (mid/late game when accuracy matters most), yes — exact expectation over all empty cells. When more than 6 cells are empty, it caps branching at a deterministic evenly spaced subset of 6 cells, renormalizes weights to 1.0, and explicitly flags <code>chance_sampling_applied: true</code> in the Explain Agent panel so no approximation is hidden.
</details>

<details>
<summary><strong>7. Why does Othello Greedy lose 0–10 to Strategic Heuristic?</strong></summary>
In Othello, flipping lots of discs early creates <em>frontier discs</em> surrounded by empty squares, giving the opponent abundant moves and forcing you to surrender corners. Strategic Heuristic prioritizes corners, mobility, and low frontier count — sweeping Greedy 10–0 across alternated openings.
</details>

<details>
<summary><strong>8. What happens if I benchmark 2048 with identical seeds — do both agents see the exact same future tiles?</strong></summary>
They start from the exact same initial board, because paired seeds (<code>seed + i * 53</code>) match the opening spawn. Once two agents pick different slide directions, the empty cell counts differ, so spawned tile sequences naturally diverge. AI Arena documents this explicitly in the Benchmark Lab methodology notes.
</details>

<details>
<summary><strong>9. Why do Connect Four and Othello have both 3D and 2D modes, while 2048 uses CSS Grid?</strong></summary>
3D improves spatial understanding for physical tabletop games with depth (perforated Connect Four slots, flipping Othello discs, raised GridWorld obstacles). For 2048, crisp typography, instant tile legibility, touch swipes, and zero-WebGL accessibility beat decorative 3D. Every 3D board also provides an instant 2D fallback and handles <code>webglcontextlost</code>.
</details>

<details>
<summary><strong>10. Can visitors cheat by editing moves in the browser or accessing another visitor's games?</strong></summary>
No. Game rules run authoritatively on FastAPI, every move checks legal state and optimistic <code>expected_version</code>, anonymous sessions use HTTP-only cookies with HMAC-hashed tokens, cookie mutations enforce double-submit CSRF tokens, and signed snapshot tokens (<code>v=2</code>) verify HMAC-SHA256 integrity, game type, expiration, and session ownership while re-validating every move legally on rehydration.
</details>

<details>
<summary><strong>11. What survives a Vercel serverless cold start or redeployment?</strong></summary>
Without a managed PostgreSQL <code>DATABASE_URL</code> attached, Vercel Python uses ephemeral <code>/tmp/ai_arena.db</code> per container. Active game sessions travel seamlessly across containers via HMAC-SHA256 v2 signed snapshots, while custom benchmark runs reset on cold start (seeded baselines re-run idempotently). Attaching a free managed PostgreSQL URL (Neon, Supabase, or Render Postgres) makes all history fully durable with zero code changes.
</details>

<details>
<summary><strong>12. How much does it cost to host AI Arena?</strong></summary>
<strong>$0/month.</strong> Both <code>ai-arena-web</code> (Next.js 15) and <code>ai-arena-api</code> (Python 3.12 serverless) run on Vercel's free Hobby tier with zero paid API keys. A ready-to-use <code>render.yaml</code> blueprint is also included for Render native Python + free PostgreSQL.
</details>

<details>
<summary><strong>13. How does the optional LLM agent work if someone configures an API key?</strong></summary>
Set <code>LLM_PROVIDER=openai</code> or <code>gemini</code> plus the matching server-side key in backend environment variables (never exposed to browser bundles). The adapter enforces strict JSON output (<code>selected_column</code> + concise <code>summary</code>), validates legality, enforces timeouts &amp; token caps, and records invalid outputs honestly instead of hiding them.
</details>

<details>
<summary><strong>14. Can I reproduce the exact benchmark tables myself?</strong></summary>
Yes — run <code>python scripts/run_initial_experiments.py</code> and <code>python scripts/run_v2_experiments.py</code> inside <code>backend/</code>. Every seed, sample size, and JSON output is committed in <code>experiments/reports/</code>. (Wall-clock latencies will vary slightly by CPU speed.)
</details>

---

## Windows PowerShell Local Setup (No Docker)

**Prerequisites:** Python `3.11+`, Node.js `20+`, optional [`uv`](https://docs.astral.sh/uv/).

```powershell
# 1. Backend (FastAPI + SQLite)
cd backend
uv venv .venv --python 3.11
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
Copy-Item .env.example .env
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# 2. Frontend (Next.js 15 + Three.js) — open a second terminal
cd frontend
npm install --legacy-peer-deps
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Interactive Swagger API docs live at `http://127.0.0.1:8000/docs`.

### Reproducible Training, Benchmarks & Tests
```powershell
# Offline Q-learning CLI
cd backend
.venv\Scripts\python.exe -m app.learning.cli train --episodes 800 --seed 2027 --output artifacts/qtable_8x8_v1.json
.venv\Scripts\python.exe -m app.learning.cli evaluate --artifact artifacts/qtable_8x8_v1.json
.venv\Scripts\python.exe -m app.learning.cli compare --artifact artifacts/qtable_8x8_v1.json

# Reproduce saved JSON benchmark reports
.venv\Scripts\python.exe scripts/run_initial_experiments.py
.venv\Scripts\python.exe scripts/run_v2_experiments.py

# Backend lint + tests (42 tests)
.venv\Scripts\ruff.exe check app tests
.venv\Scripts\pytest.exe -v

# Frontend checks + production build
cd ..\frontend
npm run typecheck
npm run lint
npm test
npm run build
```

---

## API Endpoints & Security Controls

| Endpoint Group | Routes | Purpose |
|---|---|---|
| **Health** | `GET /health`, `GET /ready` | Liveness & DB readiness |
| **Agents** | `GET /api/v1/agents?game=` | Full 18-agent metadata catalog |
| **Connect Four** | `POST /api/v1/games`, `GET .../games/{id}`, `POST .../move`, `POST .../agent-step`, `POST .../undo`, `GET .../replay` | Server-authoritative Connect Four + Explain Agent |
| **GridWorld** | `GET/POST /api/v1/gridworld/maps`, `POST .../run`, `GET .../training` | Map generator, pathfinders, Q-table runner & curve |
| **Othello** | `POST /api/v1/othello/games`, `GET .../games/{id}`, `POST .../move`, `POST .../agent-step`, `POST .../undo`, `GET .../replay` | Official 8×8 rules, forced passes, MCTS (UCT) |
| **2048** | `POST /api/v1/2048/games`, `GET .../games/{id}`, `POST .../move`, `POST .../agent-step`, `POST .../undo`, `GET .../replay` | Seeded slides, Expectimax chance-node telemetry |
| **Benchmarks** | `GET/POST /api/v1/benchmarks`, `GET .../{id}`, `POST .../{id}/cancel`, `GET .../{id}/export?format=csv\|json\|md` | Bounded runner, Wilson 95% CIs, exports |
| **Analytics** | `GET /api/v1/analytics`, `POST /api/v1/analytics/events` | Separated algorithm metrics & no-PII session telemetry |

**Security Highlights:** Server-side input bounds via Pydantic v2 · 256 KB max request payload · per-IP sliding-window rate limits (60 mutating / 180 read req/min) · double-submit CSRF tokens · HTTP-only `Secure; SameSite=Lax` cookies · HMAC-SHA256 v2 signed snapshots · zero arbitrary code execution · `nosniff`, `DENY` framing, strict referrer headers · zero secrets in client bundles. Full details: [`SECURITY.md`](SECURITY.md).

---

## Known Limitations & Persistence Matrix

| Mode | Active Game State | Custom Benchmark History | Survives Cold Starts / Redeploys? |
|---|---|---|---|
| **Local SQLite** | `backend/ai_arena.db` | `backend/ai_arena.db` | Yes (local disk) |
| **Vercel Serverless (current, \$0)** | In-memory + HMAC-SHA256 v2 signed tokens (`X-Game-Token`) | Ephemeral `/tmp/ai_arena.db` + auto-seeded baselines | Active games survive container hops; custom benchmarks reset on cold start |
| **Managed PostgreSQL (`DATABASE_URL`)** | PostgreSQL tables | PostgreSQL tables | **Yes — fully durable** |

- **Serverless compute cap:** Inline Othello and 2048 benchmarks on Vercel Python are capped at `24` matches/episodes per request to stay well inside the 60s function timeout.
- **Snapshot rollback note:** Cryptographic signing prevents tampering and cross-session reuse, though without a shared durable DB it cannot by itself stop a client from replaying an earlier valid snapshot token. See [`docs/persistence.md`](docs/persistence.md).

---

## Documentation Index

- **Product Management (`product/`):** [PRD v1](product/PRD.md) · [PRD v2](product/PRD-v2.md) · [Personas](product/personas.md) · [User Journey](product/user-journey.md) · [Competitor Analysis](product/competitor-analysis.md) · [Roadmap](product/roadmap.md) · [Prioritization (RICE)](product/prioritization.md) · [Metrics](product/metrics.md) · [Experiment Plan](product/experiment-plan.md) · [Case Study](product/case-study.md) · [Pilot Plan](product/pilot-plan.md)
- **Engineering (`docs/`):** [Architecture](docs/architecture.md) · [Algorithms](docs/algorithms.md) · [Evaluation](docs/evaluation.md) · [Persistence](docs/persistence.md) · [Graphics](docs/graphics.md) · [Deployment](docs/deployment.md) · [Security](docs/security.md) · [SDLC](docs/sdlc.md) · [Sokoban Roadmap](docs/sokoban-roadmap.md) · [ADR-001](docs/adr/001-decoupled-engines-and-proxy.md) · [ADR-002](docs/adr/002-offline-q-learning-artifact.md)
- **Governance:** [SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [LICENSE (MIT)](LICENSE) · [render.yaml](render.yaml)

---

## Two-Minute Recruiter Demo Script

1. **Landing Page (`/`):** Orbit the interactive 3D Connect Four studio cabinet and drop a disc — zero install, zero API key.
2. **Game Arena Gallery (`/arena`):** Show all 4 games and filter by paradigm (`Minimax / α-β`, `Pathfinding & RL`, `MCTS`, `Expectimax`).
3. **Othello (`/othello`):** Place a legal opening disc on the 3D emerald-teal felt board, then switch to **Explain Agent** to show MCTS root visit counts and the honest random-rollout estimator label.
4. **2048 (`/2048`):** Click **Step** (or **AI Autoplay** → **Pause AI**) and point out **Decision Nodes**, **Chance Nodes**, disclosed empty-cell capping, and the Direction Value Estimates chart.
5. **Connect Four (`/connect-four`):** Drop in column `4` (or press key `4`), toggle **Search Tree** vs **Alternatives**, and click **Replay**.
6. **GridWorld (`/gridworld`) & Analytics (`/analytics`):** Run **Compare All** (BFS/A* vs offline Q-learning), click a cell to inspect `Q(s, a)`, then show the 800-episode reward curve, SHA-256 checksum, and honest 66.7% held-out score.

---

## Future Roadmap (Sokoban)

**Sokoban** (box-pushing puzzle planning with A* bipartite lower-bound heuristics, freeze/wall-line deadlock pruning, and level solvability validation) is fully specified in [`docs/sokoban-roadmap.md`](docs/sokoban-roadmap.md) and intentionally excluded from active navigation until ready for full implementation and benchmarking.

---

## Author & Skills

**Gunjan Jain** — *Generative AI Developer · AI Engineer · AI Product Manager · Technical Product Manager*  
GitHub: [https://github.com/Gunjannnn30](https://github.com/Gunjannnn30)

**Skills Demonstrated:** Classical Game AI · Minimax & Alpha-Beta Pruning · Monte Carlo Tree Search (UCT) · Expectimax Stochastic Search · BFS & A\* Pathfinding · Tabular Q-Learning & Held-Out Evaluation · Statistical Benchmarking (Wilson CI, P50/P95) · Python / FastAPI / SQLAlchemy / Alembic · Next.js 15 / React 19 / TypeScript / Tailwind CSS v4 · Three.js / React Three Fiber · Recharts · Playwright E2E · GitHub Actions CI/CD · Application Security (HMAC, CSRF, Session Isolation) · Product Management (PRDs, RICE, Experiment Design, Case Studies).
