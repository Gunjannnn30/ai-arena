# ADR-002: Offline Tabular Q-Learning Artifact Over On-Demand Training

- **Status:** Accepted
- **Date:** 2027-01-01
- **Context:** Training RL models inside visitor HTTP requests causes unpredictable latency, CPU starvation, and irreproducible demos.
- **Decision:** Provide a reproducible CPU-only CLI (`python -m app.learning.cli train`) that writes a JSON Q-table artifact with training curve, held-out evaluation vs BFS/A*/Random, and SHA-256 checksum (`backend/artifacts/qtable_8x8_v1.json`). Bundle and seed it idempotently.
- **Consequences:** Instant sub-millisecond inference, auditable checksum, honest separation of train vs held-out generalization (66.7% on unseen maps), and zero GPU dependency.
