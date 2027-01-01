# Engineering & Product Case Study — AI Arena

> **Honesty Note:** This case study documents actual architectural decisions, measured outputs, and tradeoffs from building AI Arena. No fabricated interviews or business revenue claims are included.

## 1. Context & Differentiation
Gunjan Jain's existing portfolio already covered RAG (`RAG-Pipeline-Hybrid-Search`), multimodal retrieval (`fieldnote`), HITL workflow agents (`agentops-desk-ai`), product signal mining (`ProductSignal-AI`), AI governance (`sentinelai`), and a 3D corporate office (`TheAgent-corporate`). AI Arena fills a distinct capability gap: **classical game search, model-free reinforcement learning, algorithm visualization, and statistically honest benchmarking**.

## 2. Key Engineering Tradeoffs
1. **Identical Move Ordering for Fair Search Comparisons:** Minimax and Alpha-Beta share `ordered_columns(legal, center_first=True)` and the exact same `evaluate_board` heuristic so pruning differences reflect the algorithm, not hidden ordering shortcuts.
2. **Offline Q-Learning Artifact vs Training on Request:** Rather than training RL models on visitor HTTP requests, the CLI (`python -m app.learning.cli train`) produces a deterministic JSON artifact (`qtable_8x8_v1.json`) verified by SHA-256 checksum. On the canonical 8×8 training map it solves in **14 steps (reward 11.44)**, converging ≥90% by episode **200**. On 3 unseen held-out maps it succeeds on **2/3 (66.7%)**, transparently exposing tabular RL's generalization boundary.
3. **Same-Origin Next.js Proxy:** Browser calls route through `/api/proxy/[...path]`, keeping backend URLs and optional LLM keys strictly server-side while forwarding HTTP-only session and CSRF cookies cleanly.
4. **3D Studio Craft + Accessible 2D Fallback:** Connect Four renders a perforated extruded 3D cabinet with CVD-safe geometric disc emblems (violet ring vs amber diamond), paired with a keyboard-navigable (keys `1–7`) 2D grid fallback.

## 3. Known Limitations
- In-process `ThreadPoolExecutor` benchmark jobs do not survive server restarts (documented as single-worker MVP).
- Tabular Q-learning is limited to the 8×8 canonical state space; larger/unseen layouts rely on planners or retraining.
- Free-tier hosting cold starts can add initial latency on first request.
