from __future__ import annotations

import json
import time
from typing import Any

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.agents.base import AgentDecision, EvaluatedMove
from app.agents.connect_four_agents import ConnectFourAgent, HeuristicConnectFourAgent
from app.games.connect_four.engine import ConnectFourState


class LLMConnectFourOutput(BaseModel):
    selected_column: int = Field(..., ge=0, le=6)
    summary: str = Field(..., min_length=1, max_length=240)


class OptionalLLMConnectFourAgent(ConnectFourAgent):
    """Server-side optional LLM Connect Four agent.

    Disabled by default when LLM_PROVIDER=disabled or no API key is configured.
    Never exposes private reasoning, validates every move strictly, records invalid outputs
    honestly, and uses a labeled fallback only when explicitly enabled.
    """

    agent_id = "c4_llm"
    algorithm = "llm_structured"

    def __init__(
        self,
        *,
        provider: str = "disabled",
        openai_api_key: str = "",
        openai_model: str = "gpt-4o-mini",
        gemini_api_key: str = "",
        gemini_model: str = "gemini-2.0-flash",
        timeout_seconds: float = 8.0,
        max_tokens: int = 150,
        allow_fallback: bool = False,
    ) -> None:
        self.provider = (provider or "disabled").lower()
        self.openai_api_key = openai_api_key
        self.openai_model = openai_model
        self.gemini_api_key = gemini_api_key
        self.gemini_model = gemini_model
        self.timeout_seconds = max(1.0, min(15.0, timeout_seconds))
        self.max_tokens = max(50, min(256, max_tokens))
        self.allow_fallback = allow_fallback

    @property
    def is_available(self) -> bool:
        if self.provider == "openai" and self.openai_api_key:
            return True
        return bool(self.provider == "gemini" and self.gemini_api_key)

    @property
    def active_model(self) -> str:
        if self.provider == "openai":
            return self.openai_model
        if self.provider == "gemini":
            return self.gemini_model
        return "none"

    def _build_prompt(self, state: ConnectFourState) -> str:
        board_rows = "\n".join(
            f"row {r}: {state.board[r]}" for r in range(len(state.board))
        )
        return (
            "You are playing Connect Four (6 rows x 7 columns, 0-indexed columns 0..6, row 0 is top).\n"
            f"You are player {state.current_player} (empty=0, player1=1, player2=2).\n"
            f"Legal columns: {state.legal_moves()}.\n"
            f"Current board:\n{board_rows}\n"
            'Respond ONLY with valid JSON: {"selected_column": <int>, "summary": "<one concise sentence>"}. '
            "Do not include markdown fences or hidden chain-of-thought."
        )

    def _call_provider(self, prompt: str) -> tuple[str, int | None]:
        if self.provider == "openai":
            with httpx.Client(timeout=self.timeout_seconds) as client:
                resp = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {self.openai_api_key}"},
                    json={
                        "model": self.openai_model,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.1,
                        "max_tokens": self.max_tokens,
                        "response_format": {"type": "json_object"},
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["choices"][0]["message"]["content"]
                tokens = data.get("usage", {}).get("total_tokens")
                return text, tokens

        if self.provider == "gemini":
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{self.gemini_model}:generateContent?key={self.gemini_api_key}"
            )
            with httpx.Client(timeout=self.timeout_seconds) as client:
                resp = client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {
                            "temperature": 0.1,
                            "maxOutputTokens": self.max_tokens,
                            "responseMimeType": "application/json",
                        },
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                usage = data.get("usageMetadata", {})
                tokens = usage.get("totalTokenCount")
                return text, tokens

        raise RuntimeError(f"LLM provider '{self.provider}' is not enabled or missing API key.")

    def choose_move(
        self,
        state: ConnectFourState,
        *,
        seed: int | None = None,
        depth: int | None = None,
        time_limit_ms: int = 8000,
        include_tree: bool = False,
    ) -> AgentDecision:
        if not self.is_available:
            raise RuntimeError(
                "LLM agent is disabled on this server (no provider configured). "
                "All core Connect Four agents run locally without any API key."
            )

        t0 = time.perf_counter()
        legal = state.legal_moves()
        prompt = self._build_prompt(state)
        tokens_used: int | None = None
        invalid_output = False
        timed_out = False
        error_msg = ""

        try:
            raw_text, tokens_used = self._call_provider(prompt)
            parsed_json: dict[str, Any] = json.loads(raw_text)
            validated = LLMConnectFourOutput.model_validate(parsed_json)
            if validated.selected_column not in legal:
                invalid_output = True
                error_msg = f"LLM returned illegal column {validated.selected_column}."
            else:
                dt = (time.perf_counter() - t0) * 1000.0
                evals = [
                    EvaluatedMove(
                        action=c,
                        score=1.0 if c == validated.selected_column else 0.0,
                        selected=(c == validated.selected_column),
                        note="LLM selected" if c == validated.selected_column else "",
                    )
                    for c in legal
                ]
                return AgentDecision(
                    agent_id=self.agent_id,
                    algorithm=self.algorithm,
                    selected_action=validated.selected_column,
                    legal_actions=list(legal),
                    decision_time_ms=dt,
                    nodes_expanded=1,
                    evaluated_moves=evals,
                    summary=validated.summary,
                    configuration={"provider": self.provider, "model": self.active_model},
                    llm_provider=self.provider,
                    llm_model=self.active_model,
                    tokens_used=tokens_used,
                )
        except httpx.TimeoutException:
            timed_out = True
            error_msg = "LLM request timed out."
        except (json.JSONDecodeError, ValidationError, KeyError, IndexError, httpx.HTTPError) as exc:
            invalid_output = True
            error_msg = f"LLM output validation or request failed: {type(exc).__name__}"

        if not self.allow_fallback:
            raise ValueError(f"{error_msg} (fallback disabled; failure recorded).")

        fallback = HeuristicConnectFourAgent().choose_move(state, seed=seed, include_tree=False)
        dt = (time.perf_counter() - t0) * 1000.0
        fallback.agent_id = self.agent_id
        fallback.algorithm = self.algorithm
        fallback.decision_time_ms = dt
        fallback.invalid_output = invalid_output
        fallback.timed_out = timed_out
        fallback.fallback_used = True
        fallback.llm_provider = self.provider
        fallback.llm_model = self.active_model
        fallback.tokens_used = tokens_used
        fallback.summary = f"[FALLBACK: Heuristic] {error_msg} Chose column {int(fallback.selected_action) + 1}."
        return fallback
