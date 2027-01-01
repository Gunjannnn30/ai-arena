# Architecture Overview — AI Arena

```mermaid
flowchart LR
  User["Browser (Desktop / Mobile)"] --> Next["Next.js 15 Frontend (Vercel)"]
  Next --> Proxy["Same-Origin API Proxy (/api/proxy/*)"]
  Proxy --> API["FastAPI Backend (Native Python)"]
  API --> Engine["Authoritative Game Engines (Connect Four, GridWorld)"]
  API --> Agents["Shared Agent Registry (Random, Heuristic, Minimax, Alpha-Beta, BFS, A*, Q-Learning, Optional LLM)"]
  API --> Runner["Bounded Benchmark Runner (ThreadPoolExecutor)"]
  API --> DB["PostgreSQL (prod) / SQLite (local)"]
  CLI["Offline Q-Learning CLI"] --> Art["Checksummed Q-Table Artifact (JSON + SHA-256)"]
  Art --> API
```

## Module Boundaries
- **Game Engines (`backend/app/games/`):** Pure Python state machines independent of FastAPI, SQLAlchemy, and Three.js.
- **Agents (`backend/app/agents/`):** Shared `AgentDecision` and `AgentMetadata` contract exposing `info_access`, `nodes_expanded`, `nodes_pruned`, `decision_time_ms`, and optional capped `decision_tree`.
- **Learning (`backend/app/learning/`):** Offline CPU-only tabular Q-learning trainer, evaluator, and comparator CLI.
- **Benchmarks (`backend/app/benchmarks/`):** Bounded background job runner with player alternation, cancellation checks, Wilson 95% CIs, and CSV/JSON/Markdown exporters.
- **Frontend (`frontend/`):** Next.js App Router with lazy-loaded React Three Fiber scenes, accessible 2D fallbacks, Recharts visualizations, and strict TypeScript types.
