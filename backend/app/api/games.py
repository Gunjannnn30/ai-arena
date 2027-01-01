from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.registry import get_connect_four_agent
from app.database import get_db
from app.games.connect_four.engine import ConnectFourState, InvalidMoveError
from app.models.entities import AuditEvent, DemoSession, GameMove, GameRecord
from app.schemas.api_schemas import AgentStepRequest, CreateGameRequest, MoveRequest
from app.services.session import get_or_create_session
from app.services.snapshot import sign_game_snapshot, verify_game_snapshot

router = APIRouter(prefix="/api/v1/games", tags=["games"])


def _build_snapshot_token(game: GameRecord, session_token_hash: str | None = None) -> str:
    return sign_game_snapshot(
        {
            "id": game.id,
            "session_token_hash": session_token_hash,
            "mode": game.mode,
            "player_1_type": game.player_1_type,
            "player_2_type": game.player_2_type,
            "player_1_depth": game.player_1_depth,
            "player_2_depth": game.player_2_depth,
            "seed": game.seed,
            "moves": [
                {
                    "col": m.col_idx,
                    "actor_id": m.actor_id,
                    "dt": m.decision_time_ms,
                    "nodes": m.nodes_expanded,
                    "pruned": m.nodes_pruned,
                    "score": m.heuristic_score,
                }
                for m in sorted(game.moves, key=lambda x: x.move_number)
            ],
        }
    )


def _serialize_game(
    game: GameRecord, include_moves: bool = True, session_token_hash: str | None = None
) -> dict:
    state = ConnectFourState.from_board(game.board_json, game.current_player)  # type: ignore[arg-type]
    state.status = game.status  # type: ignore[assignment]
    state.winning_cells = tuple((c[0], c[1]) for c in (game.winning_cells_json or []))
    moves = []
    if include_moves:
        for m in game.moves:
            moves.append(
                {
                    "move_number": m.move_number,
                    "player": m.player,
                    "actor_id": m.actor_id,
                    "row": m.row_idx,
                    "col": m.col_idx,
                    "decision_time_ms": round(m.decision_time_ms, 3),
                    "nodes_expanded": m.nodes_expanded,
                    "nodes_pruned": m.nodes_pruned,
                    "heuristic_score": round(m.heuristic_score, 4) if m.heuristic_score is not None else None,
                    "decision": m.decision_json,
                    "created_at": m.created_at.isoformat() if m.created_at else None,
                }
            )
    return {
        "id": game.id,
        "game_type": game.game_type,
        "mode": game.mode,
        "player_1_type": game.player_1_type,
        "player_2_type": game.player_2_type,
        "player_1_depth": game.player_1_depth,
        "player_2_depth": game.player_2_depth,
        "seed": game.seed,
        "status": game.status,
        "current_player": game.current_player,
        "board": game.board_json,
        "winning_cells": game.winning_cells_json or [],
        "legal_moves": state.legal_moves(),
        "move_count": game.move_count,
        "version": game.version,
        "moves": moves,
        "state_token": _build_snapshot_token(game, session_token_hash) if include_moves else None,
        "created_at": game.created_at.isoformat() if game.created_at else None,
        "updated_at": game.updated_at.isoformat() if game.updated_at else None,
    }


def _rehydrate_from_snapshot(
    game_id: str, sess: DemoSession, token: str | None, db: Session
) -> GameRecord | None:
    snap = verify_game_snapshot(token)
    if (
        not snap
        or snap.get("id") != game_id
        or not snap.get("session_token_hash")
        or snap.get("session_token_hash") != sess.token_hash
    ):
        return None
    try:
        state = ConnectFourState()
        move_records: list[GameMove] = []
        for idx, mv in enumerate(snap.get("moves", []), start=1):
            res = state.apply_move(int(mv["col"]))
            move_records.append(
                GameMove(
                    game_id=game_id,
                    move_number=idx,
                    player=res.player,
                    actor_id=str(mv.get("actor_id", "human")),
                    row_idx=res.row,
                    col_idx=res.col,
                    decision_time_ms=float(mv.get("dt", 0.0)),
                    nodes_expanded=int(mv.get("nodes", 0)),
                    nodes_pruned=int(mv.get("pruned", 0)),
                    heuristic_score=mv.get("score"),
                    decision_json=None,
                )
            )
        game = GameRecord(
            id=game_id,
            session_id=sess.id,
            game_type="connect_four",
            mode=str(snap["mode"]),
            player_1_type=str(snap["player_1_type"]),
            player_2_type=str(snap["player_2_type"]),
            player_1_depth=int(snap["player_1_depth"]),
            player_2_depth=int(snap["player_2_depth"]),
            seed=int(snap["seed"]),
            status=state.status,
            current_player=state.current_player,
            board_json=state.board,
            winning_cells_json=[list(c) for c in state.winning_cells],
            move_count=state.move_count,
            version=state.move_count + 1,
        )
        db.add(game)
        db.flush()
        db.add_all(move_records)
        db.commit()
        db.refresh(game)
        return game
    except Exception:
        db.rollback()
        return None


def _get_owned_game(
    game_id: str, sess: DemoSession, db: Session, request: Request | None = None
) -> GameRecord:
    game = db.get(GameRecord, game_id)
    if game and game.session_id == sess.id:
        return game
    if not game and request is not None:
        token = request.headers.get("X-Game-Token")
        rehydrated = _rehydrate_from_snapshot(game_id, sess, token, db)
        if rehydrated:
            return rehydrated
    raise HTTPException(status_code=404, detail="Game not found in current session.")


@router.get("")
def list_games(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    sess = get_or_create_session(request, response, db)
    rows = db.scalars(
        select(GameRecord)
        .where(GameRecord.session_id == sess.id)
        .order_by(GameRecord.updated_at.desc())
        .limit(25)
    ).all()
    return {"games": [_serialize_game(g, include_moves=False) for g in rows]}


@router.post("", status_code=201)
def create_game(
    payload: CreateGameRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    # Validate requested agent ids
    for actor in (payload.player_1_type, payload.player_2_type):
        if actor != "human":
            try:
                agent = get_connect_four_agent(actor)
                if actor == "c4_llm" and not getattr(agent, "is_available", False):
                    raise HTTPException(
                        status_code=400,
                        detail="Optional LLM agent is disabled on this server (no API key configured).",
                    )
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

    init = ConnectFourState()
    game = GameRecord(
        session_id=sess.id,
        game_type="connect_four",
        mode=payload.mode,
        player_1_type=payload.player_1_type,
        player_2_type=payload.player_2_type,
        player_1_depth=payload.player_1_depth,
        player_2_depth=payload.player_2_depth,
        seed=payload.seed,
        status=init.status,
        current_player=init.current_player,
        board_json=init.board,
        winning_cells_json=[],
        move_count=0,
        version=1,
    )
    db.add(game)
    db.add(AuditEvent(session_id=sess.id, event_type="demo_started", payload_json={"mode": payload.mode}))
    db.commit()
    db.refresh(game)
    return _serialize_game(game, session_token_hash=sess.token_hash)


@router.get("/{game_id}")
def get_game(game_id: str, request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    sess = get_or_create_session(request, response, db)
    game = _get_owned_game(game_id, sess, db, request)
    return _serialize_game(game, session_token_hash=sess.token_hash)


@router.post("/{game_id}/move")
def make_human_move(
    game_id: str,
    payload: MoveRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    game = _get_owned_game(game_id, sess, db, request)

    if payload.expected_version is not None and game.version != payload.expected_version:
        raise HTTPException(
            status_code=409,
            detail=f"Version conflict: expected {payload.expected_version}, current {game.version}.",
        )

    state = ConnectFourState.from_board(game.board_json, game.current_player)  # type: ignore[arg-type]
    if state.is_terminal:
        raise HTTPException(status_code=409, detail="Game has already ended.")

    actor = game.player_1_type if game.current_player == 1 else game.player_2_type
    if actor != "human":
        raise HTTPException(
            status_code=409,
            detail=f"It is currently player {game.current_player}'s turn ({actor}); use /agent-step.",
        )

    try:
        res = state.apply_move(payload.column)
    except InvalidMoveError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    move_num = game.move_count + 1
    db.add(
        GameMove(
            game_id=game.id,
            move_number=move_num,
            player=res.player,
            actor_id="human",
            row_idx=res.row,
            col_idx=res.col,
            decision_time_ms=0.0,
            nodes_expanded=0,
            nodes_pruned=0,
            heuristic_score=None,
            decision_json={"actor": "human", "summary": f"Human placed piece in column {res.col + 1}."},
        )
    )
    game.board_json = state.board
    game.status = state.status
    game.current_player = state.current_player
    game.winning_cells_json = [list(c) for c in state.winning_cells]
    game.move_count = move_num
    game.version += 1

    if state.is_terminal:
        db.add(
            AuditEvent(
                session_id=sess.id,
                event_type="game_completed",
                payload_json={"game_id": game.id, "status": state.status, "moves": move_num},
            )
        )

    db.commit()
    db.refresh(game)
    return _serialize_game(game, session_token_hash=sess.token_hash)


@router.post("/{game_id}/agent-step")
def run_agent_step(
    game_id: str,
    payload: AgentStepRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    game = _get_owned_game(game_id, sess, db, request)

    if payload.expected_version is not None and game.version != payload.expected_version:
        raise HTTPException(
            status_code=409,
            detail=f"Version conflict: expected {payload.expected_version}, current {game.version}.",
        )

    state = ConnectFourState.from_board(game.board_json, game.current_player)  # type: ignore[arg-type]
    if state.is_terminal:
        raise HTTPException(status_code=409, detail="Game has already ended.")

    actor_id = game.player_1_type if game.current_player == 1 else game.player_2_type
    if actor_id == "human":
        raise HTTPException(status_code=409, detail="Current turn belongs to a human player.")

    default_depth = game.player_1_depth if game.current_player == 1 else game.player_2_depth
    depth = payload.depth if payload.depth is not None else default_depth

    try:
        agent = get_connect_four_agent(actor_id)
        decision = agent.choose_move(
            state,
            seed=game.seed + game.move_count * 17,
            depth=depth,
            time_limit_ms=payload.time_limit_ms,
            include_tree=payload.include_tree,
        )
        res = state.apply_move(int(decision.selected_action))
    except InvalidMoveError as exc:
        raise HTTPException(status_code=422, detail=f"Agent produced illegal move: {exc}") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    move_num = game.move_count + 1
    decision_dict = decision.to_dict()
    db.add(
        GameMove(
            game_id=game.id,
            move_number=move_num,
            player=res.player,
            actor_id=actor_id,
            row_idx=res.row,
            col_idx=res.col,
            decision_time_ms=decision.decision_time_ms,
            nodes_expanded=decision.nodes_expanded,
            nodes_pruned=decision.nodes_pruned,
            heuristic_score=decision.heuristic_score,
            decision_json=decision_dict,
        )
    )
    game.board_json = state.board
    game.status = state.status
    game.current_player = state.current_player
    game.winning_cells_json = [list(c) for c in state.winning_cells]
    game.move_count = move_num
    game.version += 1

    if state.is_terminal:
        db.add(
            AuditEvent(
                session_id=sess.id,
                event_type="game_completed",
                payload_json={"game_id": game.id, "status": state.status, "moves": move_num},
            )
        )

    db.commit()
    db.refresh(game)
    return {"game": _serialize_game(game, session_token_hash=sess.token_hash), "decision": decision_dict}


@router.post("/{game_id}/undo")
def undo_last_move(
    game_id: str,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    sess = get_or_create_session(request, response, db)
    game = _get_owned_game(game_id, sess, db, request)

    if game.move_count == 0:
        raise HTTPException(status_code=400, detail="No moves to undo.")

    # In human_vs_ai, undo both AI reply and last human move when possible
    undo_count = 2 if (game.mode == "human_vs_ai" and game.move_count >= 2 and game.current_player == 1) else 1
    moves_sorted = sorted(game.moves, key=lambda m: m.move_number)
    board = [r[:] for r in game.board_json]
    last_player = game.current_player

    for _ in range(undo_count):
        if not moves_sorted:
            break
        m = moves_sorted.pop()
        board[m.row_idx][m.col_idx] = 0
        last_player = m.player
        db.delete(m)

    game.board_json = board
    game.current_player = last_player
    game.status = "in_progress"
    game.winning_cells_json = []
    game.move_count = len(moves_sorted)
    game.version += 1
    db.commit()
    db.refresh(game)
    return _serialize_game(game, session_token_hash=sess.token_hash)


@router.get("/{game_id}/events")
def get_game_events(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    game = _get_owned_game(game_id, sess, db, request)
    return {
        "game_id": game.id,
        "status": game.status,
        "events": [
            {
                "move_number": m.move_number,
                "player": m.player,
                "actor_id": m.actor_id,
                "row": m.row_idx,
                "col": m.col_idx,
                "decision_time_ms": round(m.decision_time_ms, 3),
                "nodes_expanded": m.nodes_expanded,
                "nodes_pruned": m.nodes_pruned,
                "summary": (m.decision_json or {}).get("summary", ""),
            }
            for m in game.moves
        ],
    }


@router.get("/{game_id}/replay")
def get_game_replay(
    game_id: str, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    sess = get_or_create_session(request, response, db)
    game = _get_owned_game(game_id, sess, db, request)
    state = ConnectFourState()
    frames = [
        {
            "step": 0,
            "board": [r[:] for r in state.board],
            "last_move": None,
            "status": state.status,
            "winning_cells": [],
            "decision": None,
        }
    ]
    for m in game.moves:
        res = state.apply_move(m.col_idx)
        frames.append(
            {
                "step": m.move_number,
                "board": [r[:] for r in state.board],
                "last_move": {"row": res.row, "col": res.col, "player": res.player, "actor_id": m.actor_id},
                "status": state.status,
                "winning_cells": [list(c) for c in state.winning_cells],
                "decision": m.decision_json,
            }
        )
    return {
        "game_id": game.id,
        "mode": game.mode,
        "player_1_type": game.player_1_type,
        "player_2_type": game.player_2_type,
        "total_steps": len(frames) - 1,
        "frames": frames,
    }
