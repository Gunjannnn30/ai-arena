from __future__ import annotations

from app.agents.base import AgentMetadata
from app.agents.connect_four_agents import (
    AlphaBetaConnectFourAgent,
    ConnectFourAgent,
    HeuristicConnectFourAgent,
    MinimaxConnectFourAgent,
    RandomConnectFourAgent,
)
from app.agents.llm_agent import OptionalLLMConnectFourAgent
from app.config import get_settings


def get_llm_agent() -> OptionalLLMConnectFourAgent:
    s = get_settings()
    return OptionalLLMConnectFourAgent(
        provider=s.llm_provider,
        openai_api_key=s.openai_api_key,
        openai_model=s.openai_model,
        gemini_api_key=s.gemini_api_key,
        gemini_model=s.gemini_model,
        timeout_seconds=s.llm_timeout_seconds,
        max_tokens=s.llm_max_tokens,
        allow_fallback=s.llm_allow_fallback,
    )


def get_connect_four_agent(agent_id: str) -> ConnectFourAgent:
    if agent_id == "c4_random":
        return RandomConnectFourAgent()
    if agent_id == "c4_heuristic":
        return HeuristicConnectFourAgent()
    if agent_id == "c4_minimax":
        return MinimaxConnectFourAgent()
    if agent_id == "c4_alphabeta":
        return AlphaBetaConnectFourAgent()
    if agent_id == "c4_llm":
        return get_llm_agent()
    raise ValueError(f"Unknown Connect Four agent: '{agent_id}'.")


def list_all_agents() -> list[AgentMetadata]:
    llm = get_llm_agent()
    return [
        AgentMetadata(
            agent_id="c4_random",
            name="Seeded Random",
            game="connect_four",
            algorithm="seeded_random",
            version="1.0.0",
            category="baseline",
            info_access="full_board",
            description="Selects a uniformly random legal column from a deterministic PRNG seed.",
            strengths=["Reproducible floor baseline", "Near-zero latency"],
            limitations=["Ignores immediate wins and threats"],
            default_config={"seed": 42},
        ),
        AgentMetadata(
            agent_id="c4_heuristic",
            name="One-Ply Heuristic",
            game="connect_four",
            algorithm="one_ply_heuristic",
            version="1.0.0",
            category="heuristic",
            info_access="full_board",
            description="Scores legal moves using immediate wins, threat blocking, center control, and 4-cell window potentials.",
            strengths=["Tactically blocks direct threats", "Very fast decision time"],
            limitations=["No multi-turn lookahead for traps"],
            default_config={"depth": 1, "center_first": True},
        ),
        AgentMetadata(
            agent_id="c4_minimax",
            name="Minimax Search",
            game="connect_four",
            algorithm="minimax",
            version="1.0.0",
            category="search",
            info_access="full_board",
            description="Exhaustive depth-limited game-tree search with center-first move ordering and no pruning.",
            strengths=["Exact depth-bounded evaluation", "Clean pruning comparison baseline"],
            limitations=["Exponential node growth as depth increases"],
            default_config={"depth": 3, "time_limit_ms": 2000, "move_ordering": "center_first"},
        ),
        AgentMetadata(
            agent_id="c4_alphabeta",
            name="Alpha-Beta Pruning",
            game="connect_four",
            algorithm="alpha_beta",
            version="1.0.0",
            category="search",
            info_access="full_board",
            description="Exact minimax search with alpha-beta cutoffs using identical move ordering to measure pruning efficiency.",
            strengths=["Identical tactical value to Minimax at far fewer nodes", "Reaches deeper plies safely"],
            limitations=["Still exponential in worst-case ordering"],
            default_config={"depth": 4, "time_limit_ms": 2000, "move_ordering": "center_first"},
        ),
        AgentMetadata(
            agent_id="c4_llm",
            name="Optional LLM Agent",
            game="connect_four",
            algorithm="llm_structured",
            version="1.0.0",
            category="llm",
            info_access="prompt_state",
            description="Structured-output LLM adapter (OpenAI or Gemini). Disabled unless server-side credentials are configured.",
            strengths=["Natural-language decision summary", "Honest invalid-move tracking"],
            limitations=["Higher latency", "Not guaranteed optimal or legal"],
            default_config={"provider": llm.provider, "model": llm.active_model},
            requires_api_key=True,
            available=llm.is_available,
        ),
        AgentMetadata(
            agent_id="gw_random",
            name="Random Walker",
            game="gridworld",
            algorithm="seeded_random",
            version="1.0.0",
            category="baseline",
            info_access="interaction_only",
            description="Chooses uniformly random cardinal moves without seeing the map layout.",
            strengths=["Model-free floor baseline"],
            limitations=["Rarely solves larger grids within step budget"],
            default_config={"seed": 42},
        ),
        AgentMetadata(
            agent_id="gw_bfs",
            name="Breadth-First Search",
            game="gridworld",
            algorithm="breadth_first_search",
            version="1.0.0",
            category="search",
            info_access="known_map",
            description="Uninformed shortest-path planner using full map visibility (ignores hazard penalties).",
            strengths=["Guaranteed shortest hop path on unweighted grids"],
            limitations=["Expands broadly; blind to hazard costs"],
            default_config={"hazard_aware": False},
        ),
        AgentMetadata(
            agent_id="gw_astar",
            name="A* Search (Manhattan)",
            game="gridworld",
            algorithm="a_star",
            version="1.0.0",
            category="search",
            info_access="known_map",
            description="Informed planner combining Manhattan distance heuristic with optional hazard cost penalties.",
            strengths=["Finds optimal hazard-aware paths with fewer expansions than BFS"],
            limitations=["Requires full knowledge of the map upfront"],
            default_config={"heuristic": "manhattan", "hazard_aware": True},
        ),
        AgentMetadata(
            agent_id="gw_qlearning",
            name="Tabular Q-Learning",
            game="gridworld",
            algorithm="tabular_q_learning",
            version="qtable-8x8-v1",
            category="rl",
            info_access="interaction_only",
            description="Model-free RL agent trained offline via epsilon-greedy interaction. Uses saved Q-values without map peeking.",
            strengths=["Learns hazard-avoiding policy solely from reward feedback"],
            limitations=["Tabular policy generalizes poorly to unseen obstacle layouts"],
            default_config={"epsilon": 0.0, "artifact": "qtable-8x8-v1"},
        ),
    ]
