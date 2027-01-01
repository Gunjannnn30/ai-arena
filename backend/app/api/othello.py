from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.agents.mcts.othello_agents import parse_move_key
from app.agents.registry import get_othello_agent
from app.database import get_db
from app.games.othello.engine import InvalidOthelloMoveError, OthelloState
from app.schemas.api_schemas import (
    CreateOthelloGameRequest,
    OthelloAgentStepRequest,
    OthelloMoveRequest,
)
from app.services.session import get_or_create_session
from app.services.snapshot import sign_game_snapshot, verify_game_snapshot

router = APIRouter(prefix="/api/v1/othello/games", tags=["othello"])

# Lightweight in-process cache paired with HMAC-SHA256 v2 signed snapshots for serverless continuity.
_OTHELLO_STORE: dict[str, dict] = {}
_MAX_CACHED_GAMES = 250


def _cache_put(game_id: str, record: dict) -> None:
    if len(_OTHELLO_STORE) >= _MAX_CACHED_GAMES:
        oldest = next(iter(_OTHELLO_STORE))
        _OTHELLO_STORE.pop(oldest, None)
    _OTHELLO_STORE[game_id] = record


def _build_token(record: dict) -> str:
    return sign_game_snapshot(
        {
            "id": record["id"],
            "sid": record["session_token_hash"],
            "mode": record["mode"],
            "p1": record["player_1_type"],
            "p2": record["player_2_type"],
            "d1": record["player_1_depth"],
            "d2": record["player_2_depth"],
            "sims": record["simulations"],
            "seed": record["seed"],
            "moves": [
                {"r": m["row"], "c": m["col"], "a": m["actor_id"]}
                for m in record["moves"]
                if not m.get("pass")
            ],
        },
        game_type="othello",
    )


def _rebuild_state(record: dict) -> OthelloState:
    st = OthelloState()
    for m in record["moves"]:
        if not m.get("pass"):
            st.apply_move(int(m["row"]), int(m["col"]), actor_id=str(m.get("actor_id", "player")))
    return st


def _serialize(record: dict) -> dict:
    st = _rebuild_state(record)
    d = st.to_dict()
    return {
        "id": record["id"],
        "game_type": "othello",
        "mode": record["mode"],
        "player_1_type": record["player_1_type"],
        "player_2_type": record["player_2_type"],
        "player_1_depth": record["player_1_depth"],
        "player_2_depth": record["player_2_depth"],
        "simulations": record["simulations"],
        "seed": record["seed"],
        "version": record["version"],
        "moves": record["moves"],
        "state_token": _build_token(record),
        "updated_at": record["updated_at"],
        **d,
    }


def _load_owned(game_id: str, session_token_hash: str, request: Request) -> dict:
    rec = _OTHELLO_STORE.get(game_id)
    if rec and rec["session_token_hash"] == session_token_hash:
        return rec
    if rec and rec["session_token_hash"] != session_token_hash:
        raise HTTPException(status_code=404, detail="Othello game not found in current session.")

    # Verify v2 HMAC-signed snapshot for multi-container serverless continuity
    snap = verify_game_snapshot(request.headers.get("X-Game-Token"), expected_game="othello", allow_v1=False)
    if not snap or snap.get("id") != game_id or snap.get("sid") != session_token_hash:
        raise HTTPException(status_code=404, detail="Othello game not found in current session.")

    # Re-validate every move legally on rehydration
    try:
        st = OthelloState()
        rebuilt_moves: list[dict] = []
        for mv in snap.get("moves", []):
            res = st.apply_move(int(mv["r"]), int(mv["c"]), actor_id=str(mv.get("a", "player")))
            rebuilt_moves.append(
                {
                    "move_number": st.move_count,
                    "player": res.player,
                    "actor_id": str(mv.get("a", "player")),
                    "row": res.row,
                    "col": res.col,
                    "flipped": [[r, c] for r, c in res.flipped],
                    "passed_players": list(res.passed_players),
                    "pass": False,
                    "decision": None,
                }
            )
    except InvalidOthelloMoveError as exc:
        raise HTTPException(status_code=400, detail=f"Corrupted snapshot rejected: {exc}") from exc

    rec = {
        "id": game_id,
        "session_token_hash": session_token_hash,
        "mode": str(snap["mode"]),
        "player_1_type": str(snap["p1"]),
        "player_2_type": str(snap["p2"]),
        "player_1_depth": int(snap["d1"]),
        "player_2_depth": int(snap["d2"]),
        "simulations": int(snap.get("sims", 160)),
        "seed": int(snap["seed"]),
        "version": len(rebuilt_moves) + 1,
        "moves": rebuilt_moves,
        "updated_at": datetime.now(UTC).isoformat(),
    }
    _cache_put(game_id, rec)
    return rec


@router.post("", status_code=201)
def create_othello_game(
    payload: CreateOthelloGameRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    for actor in (payload.player_1_type, payload.player_2_type):
        if actor != "human":
            try:
                get_othello_agent(actor)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

    gid = str(uuid.uuid4())
    rec = {
        "id": gid,
        "session_token_hash": sess.token_hash,
        "mode": payload.mode,
        "player_1_type": payload.player_1_type,
        "player_2_type": payload.player_2_type,
        "player_1_depth": payload.player_1_depth,
        "player_2_depth": payload.player_2_depth,
        "simulations": payload.simulations,
        "seed": payload.seed,
        "version": 1,
        "moves": [],
        "updated_at": datetime.now(UTC).isoformat(),
    }
    _cache_put(gid, rec)
    return _serialize(rec)


@router.get("/{game_id}")
def get_othello_game(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    return _serialize(rec)


@router.post("/{game_id}/move")
def make_othello_move(
    game_id: str,
    payload: OthelloMoveRequest,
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
    if st.is_terminal:
        raise HTTPException(status_code=409, detail="Game has already ended.")
    actor = rec["player_1_type"] if st.current_player == 1 else rec["player_2_type"]
    if actor != "human":
        raise HTTPException(status_code=409, detail=f"Current turn belongs to AI ({actor}); use /agent-step.")

    try:
        res = st.apply_move(payload.row, payload.col, actor_id="human")
    except InvalidOthelloMoveError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    rec["moves"].append(
        {
            "move_number": st.move_count,
            "player": res.player,
            "actor_id": "human",
            "row": res.row,
            "col": res.col,
            "flipped": [[r, c] for r, c in res.flipped],
            "passed_players": list(res.passed_players),
            "pass": False,
            "decision": {"actor": "human", "summary": f"Placed disc at {chr(65 + res.col)}{res.row + 1} (+{len(res.flipped)} flips)."},
        }
    )
    rec["version"] += 1
    rec["updated_at"] = datetime.now(UTC).isoformat()
    return _serialize(rec)


@router.post("/{game_id}/agent-step")
def run_othello_agent_step(
    game_id: str,
    payload: OthelloAgentStepRequest,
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
    if st.is_terminal:
        raise HTTPException(status_code=409, detail="Game has already ended.")
    actor_id = rec["player_1_type"] if st.current_player == 1 else rec["player_2_type"]
    if actor_id == "human":
        raise HTTPException(status_code=409, detail="Current turn belongs to a human player.")

    default_depth = rec["player_1_depth"] if st.current_player == 1 else rec["player_2_depth"]
    depth = payload.depth if payload.depth is not None else default_depth
    sims = payload.simulations if payload.simulations is not None else rec["simulations"]

    try:
        agent = get_othello_agent(actor_id)
        decision = agent.choose_move(
            st,
            seed=rec["seed"] + st.move_count * 13,
            depth=depth,
            simulations=sims,
            time_limit_ms=payload.time_limit_ms,
            include_tree=payload.include_tree,
        )
        r, c = parse_move_key(str(decision.selected_action))
        res = st.apply_move(r, c, actor_id=actor_id)
    except (InvalidOthelloMoveError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    dec_dict = decision.to_dict()
    rec["moves"].append(
        {
            "move_number": st.move_count,
            "player": res.player,
            "actor_id": actor_id,
            "row": res.row,
            "col": res.col,
            "flipped": [[fr, fc] for fr, fc in res.flipped],
            "passed_players": list(res.passed_players),
            "pass": False,
            "decision": dec_dict,
        }
    )
    rec["version"] += 1
    rec["updated_at"] = datetime.now(UTC).isoformat()
    return {"game": _serialize(rec), "decision": dec_dict}


@router.post("/{game_id}/undo")
def undo_othello_move(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    if not rec["moves"]:
        raise HTTPException(status_code=400, detail="No moves to undo.")

    if rec["mode"] == "human_vs_ai" and len(rec["moves"]) >= 2 and rec["moves"][-1]["actor_id"] != "human":
        rec["moves"].pop()
        rec["moves"].pop()
    else:
        rec["moves"].pop()

    rec["version"] += 1
    rec["updated_at"] = datetime.now(UTC).isoformat()
    return _serialize(rec)


@router.get("/{game_id}/replay")
def get_othello_replay(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    rec = _load_owned(game_id, sess.token_hash, request)
    st = OthelloState()
    init_d = st.to_dict()
    frames = [
        {
            "step": 0,
            "board": init_d["board"],
            "p1_count": init_d["p1_count"],
            "p2_count": init_d["p2_count"],
            "last_move": None,
            "passed_players": [],
            "status": st.status,
            "decision": None,
        }
    ]
    for mv in rec["moves"]:
        res = st.apply_move(int(mv["row"]), int(mv["col"]), actor_id=str(mv["actor_id"]))
        d = st.to_dict()
        frames.append(
            {
                "step": st.move_count,
                "board": d["board"],
                "p1_count": d["p1_count"],
                "p2_count": d["p2_count"],
                "last_move": {
                    "row": res.row,
                    "col": res.col,
                    "player": res.player,
                    "actor_id": mv["actor_id"],
                    "flipped": [[r, c] for r, c in res.flipped],
                },
                "passed_players": list(res.passed_players),
                "status": st.status,
                "decision": mv.get("decision"),
            }
        )
    return {"game_id": game_id, "total_steps": len(frames) - 1, "frames": frames}
