from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.agents.registry import get_2048_agent
from app.database import get_db
from app.games.game2048.engine import Direction, Game2048State, Invalid2048MoveError
from app.schemas.api_schemas import (
    AgentStep2048Request,
    Create2048GameRequest,
    Move2048Request,
)
from app.services.session import get_or_create_session
from app.services.snapshot import sign_game_snapshot, verify_game_snapshot

router = APIRouter(prefix="/api/v1/2048/games", tags=["2048"])

_STORE_2048: dict[str, dict] = {}
_MAX_CACHED = 250


def _cache_put(gid: str, rec: dict) -> None:
    if len(_STORE_2048) >= _MAX_CACHED:
        oldest = next(iter(_STORE_2048))
        _STORE_2048.pop(oldest, None)
    _STORE_2048[gid] = rec


def _build_token(rec: dict) -> str:
    # Keep compact replay history (last 200 directions sufficient for seamless continuity)
    return sign_game_snapshot(
        {
            "id": rec["id"],
            "sid": rec["session_token_hash"],
            "mode": rec["mode"],
            "agent_id": rec["agent_id"],
            "depth": rec["depth"],
            "seed": rec["seed"],
            "prob_two": rec["prob_two"],
            "moves": [
                {"d": m["direction"], "a": m["actor_id"]}
                for m in rec["moves"]
            ],
        },
        game_type="2048",
    )


def _rebuild_state(rec: dict) -> Game2048State:
    st = Game2048State.new_game(seed=int(rec["seed"]), prob_two=float(rec["prob_two"]))
    for m in rec["moves"]:
        st.apply_move(m["direction"], actor_id=m["actor_id"])
    return st


def _serialize(rec: dict) -> dict:
    st = _rebuild_state(rec)
    d = st.to_dict()
    return {
        "id": rec["id"],
        "game_type": "2048",
        "mode": rec["mode"],
        "agent_id": rec["agent_id"],
        "depth": rec["depth"],
        "version": rec["version"],
        "moves": [
            {
                "move_number": m["move_number"],
                "direction": m["direction"],
                "actor_id": m["actor_id"],
                "score_gained": m["score_gained"],
                "score_after": m["score_after"],
                "max_tile": m["max_tile"],
                "spawn": m["spawn"],
                "decision": m.get("decision"),
            }
            for m in rec["moves"][-40:]
        ],
        "total_moves_recorded": len(rec["moves"]),
        "state_token": _build_token(rec) if len(rec["moves"]) <= 1800 else None,
        "updated_at": rec["updated_at"],
        **d,
    }


def _load_owned(game_id: str, session_token_hash: str, request: Request) -> dict:
    rec = _STORE_2048.get(game_id)
    if rec and rec["session_token_hash"] == session_token_hash:
        return rec
    if rec and rec["session_token_hash"] != session_token_hash:
        raise HTTPException(status_code=404, detail="2048 game not found in current session.")

    snap = verify_game_snapshot(request.headers.get("X-Game-Token"), expected_game="2048", allow_v1=False)
    if not snap or snap.get("id") != game_id or snap.get("sid") != session_token_hash:
        raise HTTPException(status_code=404, detail="2048 game not found in current session.")

    try:
        st = Game2048State.new_game(seed=int(snap["seed"]), prob_two=float(snap.get("prob_two", 0.9)))
        moves: list[dict] = []
        for mv in snap.get("moves", []):
            entry = st.apply_move(mv["d"], actor_id=str(mv.get("a", "human")))
            entry["decision"] = None
            moves.append(entry)
    except Invalid2048MoveError as exc:
        raise HTTPException(status_code=400, detail=f"Corrupted snapshot rejected: {exc}") from exc

    rec = {
        "id": game_id,
        "session_token_hash": session_token_hash,
        "mode": str(snap.get("mode", "human")),
        "agent_id": str(snap.get("agent_id", "g2048_expectimax")),
        "depth": int(snap.get("depth", 2)),
        "seed": int(snap["seed"]),
        "prob_two": float(snap.get("prob_two", 0.9)),
        "version": len(moves) + 1,
        "moves": moves,
        "updated_at": datetime.now(UTC).isoformat(),
    }
    _cache_put(game_id, rec)
    return rec


@router.post("", status_code=201)
def create_2048_game(
    payload: Create2048GameRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    try:
        get_2048_agent(payload.agent_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    gid = str(uuid.uuid4())
    rec = {
        "id": gid,
        "session_token_hash": sess.token_hash,
        "mode": payload.mode,
        "agent_id": payload.agent_id,
        "depth": payload.depth,
        "seed": payload.seed,
        "prob_two": payload.prob_two,
        "version": 1,
        "moves": [],
        "updated_at": datetime.now(UTC).isoformat(),
    }
    _cache_put(gid, rec)
    return _serialize(rec)


@router.get("/{game_id}")
def get_2048_game(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    return _serialize(rec)


@router.post("/{game_id}/move")
def move_2048(
    game_id: str,
    payload: Move2048Request,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    if payload.expected_version is not None and rec["version"] != payload.expected_version:
        raise HTTPException(
            status_code=409,
            detail=f"Version conflict: expected {payload.expected_version}, current {rec['version']}.",
        )
    st = _rebuild_state(rec)
    try:
        entry = st.apply_move(payload.direction, actor_id="human")
    except Invalid2048MoveError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    entry["decision"] = {"actor": "human", "summary": f"Slid {payload.direction} (+{entry['score_gained']} pts)."}
    rec["moves"].append(entry)
    rec["version"] += 1
    rec["updated_at"] = datetime.now(UTC).isoformat()
    return _serialize(rec)


@router.post("/{game_id}/agent-step")
def agent_step_2048(
    game_id: str,
    payload: AgentStep2048Request,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    if payload.expected_version is not None and rec["version"] != payload.expected_version:
        raise HTTPException(
            status_code=409,
            detail=f"Version conflict: expected {payload.expected_version}, current {rec['version']}.",
        )

    st = _rebuild_state(rec)
    if st.status == "game_over":
        raise HTTPException(status_code=409, detail="Game is already over.")

    aid = payload.agent_id or rec["agent_id"]
    depth = payload.depth if payload.depth is not None else rec["depth"]
    try:
        agent = get_2048_agent(aid)
        decision = agent.choose_move(
            st,
            seed=rec["seed"] + st.move_count * 19,
            depth=depth,
            time_limit_ms=payload.time_limit_ms,
            include_tree=payload.include_tree,
        )
        direction: Direction = str(decision.selected_action)  # type: ignore[assignment]
        entry = st.apply_move(direction, actor_id=aid)
    except (Invalid2048MoveError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    dec_dict = decision.to_dict()
    entry["decision"] = dec_dict
    rec["moves"].append(entry)
    rec["version"] += 1
    rec["updated_at"] = datetime.now(UTC).isoformat()
    return {"game": _serialize(rec), "decision": dec_dict}


@router.post("/{game_id}/undo")
def undo_2048(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    if not rec["moves"]:
        raise HTTPException(status_code=400, detail="No moves to undo.")
    rec["moves"].pop()
    rec["version"] += 1
    rec["updated_at"] = datetime.now(UTC).isoformat()
    return _serialize(rec)


@router.get("/{game_id}/replay")
def replay_2048(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    st = Game2048State.new_game(seed=int(rec["seed"]), prob_two=float(rec["prob_two"]))
    frames = [
        {
            "step": 0,
            "board": [r[:] for r in st.board],
            "score": 0,
            "highest_tile": st.to_dict()["highest_tile"],
            "direction": None,
            "spawn": None,
            "decision": None,
        }
    ]
    for mv in rec["moves"]:
        entry = st.apply_move(mv["direction"], actor_id=mv["actor_id"])
        frames.append(
            {
                "step": entry["move_number"],
                "board": entry["board_after"],
                "score": entry["score_after"],
                "highest_tile": entry["max_tile"],
                "direction": entry["direction"],
                "spawn": entry["spawn"],
                "decision": mv.get("decision"),
            }
        )
    return {"game_id": game_id, "total_steps": len(frames) - 1, "frames": frames}
