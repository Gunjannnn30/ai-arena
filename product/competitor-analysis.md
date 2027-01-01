# Competitor & Ecosystem Analysis

**Research Date:** 2027-01-01  
**Sources:** Official documentation for OpenSpiel (`https://openspiel.readthedocs.io/`), Gymnasium (`https://gymnasium.farama.org/`), and Stable Baselines3 (`https://stable-baselines3.readthedocs.io/`).

| Tool | Primary Focus | Visual UI | Target Audience | Where AI Arena Differs |
|---|---|---|---|---|
| **OpenSpiel** (Google DeepMind) | Broad research library of games & multi-agent RL algorithms (C++/Python) | CLI / library only | Academic researchers | Browser-first playable lab, interactive decision trees, instant zero-install benchmarking |
| **Gymnasium** (Farama) | Standard Python API (`reset`/`step`) for RL environments | Optional pygame frames | RL developers | Web-native GridWorld editor, side-by-side planner vs RL comparisons, cell Q-value inspector |
| **Stable Baselines3** | Production PyTorch implementations of deep RL (PPO, DQN, SAC) | TensorBoard logs | ML engineers | Zero-GPU CPU-reproducible tabular Q-learning bundled with SHA-256 artifact and held-out eval |

## Positioning Gap
Existing frameworks excel at headless algorithm breadth for researchers comfortable in Python notebooks. **AI Arena** bridges the usability gap: it keeps strict, honest evaluation methodology while making every search decision, cutoff, and Q-value immediately inspectable in a responsive web laboratory.
