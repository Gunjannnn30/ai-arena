from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

GameType = Literal["connect_four", "gridworld", "othello", "2048"]
InfoAccess = Literal["full_board", "known_map", "interaction_only", "prompt_state"]


@dataclass
class TreeNode:
    id: str
    depth: int
    action: int | str | None
    score: float | None
    pruned: bool = False
    selected: bool = False
    player: int | None = None
    label: str = ""
    children: list[TreeNode] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "depth": self.depth,
            "action": self.action,
            "score": round(self.score, 4) if self.score is not None else None,
            "pruned": self.pruned,
            "selected": self.selected,
            "player": self.player,
            "label": self.label,
            "children": [c.to_dict() for c in self.children],
        }


@dataclass
class EvaluatedMove:
    action: int | str
    score: float
    selected: bool = False
    pruned: bool = False
    nodes: int = 0
    note: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "action": self.action,
            "score": round(self.score, 4),
            "selected": self.selected,
            "pruned": self.pruned,
            "nodes": self.nodes,
            "note": self.note,
        }


@dataclass
class AgentDecision:
    agent_id: str
    algorithm: str
    selected_action: int | str
    legal_actions: list[int | str]
    decision_time_ms: float
    search_depth: int | None = None
    nodes_expanded: int = 0
    nodes_pruned: int = 0
    heuristic_score: float | None = None
    evaluated_moves: list[EvaluatedMove] = field(default_factory=list)
    decision_tree: TreeNode | None = None
    timed_out: bool = False
    invalid_output: bool = False
    fallback_used: bool = False
    summary: str = ""
    configuration: dict[str, Any] = field(default_factory=dict)
    diagnostics: dict[str, Any] = field(default_factory=dict)
    # Optional LLM metadata (only populated when an actual LLM provider executes)
    llm_provider: str | None = None
    llm_model: str | None = None
    tokens_used: int | None = None
    estimated_cost_usd: float | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "agent_id": self.agent_id,
            "algorithm": self.algorithm,
            "selected_action": self.selected_action,
            "legal_actions": self.legal_actions,
            "decision_time_ms": round(self.decision_time_ms, 3),
            "search_depth": self.search_depth,
            "nodes_expanded": self.nodes_expanded,
            "nodes_pruned": self.nodes_pruned,
            "heuristic_score": round(self.heuristic_score, 4) if self.heuristic_score is not None else None,
            "evaluated_moves": [m.to_dict() for m in self.evaluated_moves],
            "decision_tree": self.decision_tree.to_dict() if self.decision_tree else None,
            "timed_out": self.timed_out,
            "invalid_output": self.invalid_output,
            "fallback_used": self.fallback_used,
            "summary": self.summary,
            "configuration": self.configuration,
            "diagnostics": self.diagnostics,
            "llm_provider": self.llm_provider,
            "llm_model": self.llm_model,
            "tokens_used": self.tokens_used,
            "estimated_cost_usd": self.estimated_cost_usd,
        }


@dataclass(frozen=True)
class AgentMetadata:
    agent_id: str
    name: str
    game: GameType
    algorithm: str
    version: str
    category: Literal["baseline", "heuristic", "search", "rl", "llm"]
    info_access: InfoAccess
    description: str
    strengths: list[str]
    limitations: list[str]
    default_config: dict[str, Any]
    requires_api_key: bool = False
    available: bool = True

    def to_dict(self) -> dict[str, Any]:
        return {
            "agent_id": self.agent_id,
            "name": self.name,
            "game": self.game,
            "algorithm": self.algorithm,
            "version": self.version,
            "category": self.category,
            "info_access": self.info_access,
            "description": self.description,
            "strengths": self.strengths,
            "limitations": self.limitations,
            "default_config": self.default_config,
            "requires_api_key": self.requires_api_key,
            "available": self.available,
        }
