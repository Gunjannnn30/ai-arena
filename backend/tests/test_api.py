from __future__ import annotations

import os
import tempfile
import time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Isolate test database before importing app modules
with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as _tmp:
    _TMP_DB_PATH = _tmp.name
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB_PATH}"
os.environ["CSRF_ENABLED"] = "false"

from app.benchmarks.runner import wilson_ci_95  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import create_app  # noqa: E402

_engine = create_engine(f"sqlite:///{_TMP_DB_PATH}", connect_args={"check_same_thread": False})
_TestSession = sessionmaker(bind=_engine, autoflush=False, autocommit=False, expire_on_commit=False)


def _override_db():
    db = _TestSession()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=_engine)
    app = create_app()
    app.dependency_overrides[get_db] = _override_db
    with TestClient(app) as tc:
        yield tc


def test_health_and_ready(client: TestClient):
    r1 = client.get("/health")
    assert r1.status_code == 200
    assert r1.json()["status"] == "ok"

    r2 = client.get("/ready")
    assert r2.status_code == 200
    assert r2.json()["database"] == "connected"


def test_agents_catalog(client: TestClient):
    r = client.get("/api/v1/agents")
    assert r.status_code == 200
    ids = {a["agent_id"] for a in r.json()["agents"]}
    assert {"c4_random", "c4_heuristic", "c4_minimax", "c4_alphabeta", "c4_llm", "gw_bfs", "gw_astar", "gw_qlearning"}.issubset(ids)


def test_connect_four_game_lifecycle_and_session_isolation(client: TestClient):
    # Create game in session A
    r = client.post(
        "/api/v1/games",
        json={"mode": "human_vs_ai", "player_1_type": "human", "player_2_type": "c4_alphabeta", "player_2_depth": 2},
    )
    assert r.status_code == 201
    game = r.json()
    gid = game["id"]

    # Human plays column 3
    m = client.post(f"/api/v1/games/{gid}/move", json={"column": 3, "expected_version": 1})
    assert m.status_code == 200
    assert m.json()["move_count"] == 1

    # Stale version conflict rejected
    stale = client.post(f"/api/v1/games/{gid}/move", json={"column": 2, "expected_version": 1})
    assert stale.status_code == 409

    # AI replies
    ai = client.post(f"/api/v1/games/{gid}/agent-step", json={"depth": 2, "include_tree": True})
    assert ai.status_code == 200
    dec = ai.json()["decision"]
    assert dec["nodes_expanded"] > 0
    assert dec["decision_tree"] is not None

    # Replay includes initial frame + 2 moves
    rep = client.get(f"/api/v1/games/{gid}/replay")
    assert rep.status_code == 200
    assert len(rep.json()["frames"]) == 3

    # Session isolation: a separate client/session cannot read session A's game
    with TestClient(client.app) as other_client:
        iso = other_client.get(
            f"/api/v1/games/{gid}",
            headers={"X-Arena-Session": "other-session-token-1234567890"},
        )
        assert iso.status_code == 404


def test_gridworld_api_endpoints(client: TestClient):
    maps_r = client.get("/api/v1/gridworld/maps")
    assert maps_r.status_code == 200
    assert len(maps_r.json()["presets"]) >= 3

    gen_r = client.post("/api/v1/gridworld/maps", json={"size": 8, "seed": 55, "obstacle_density": 0.2})
    assert gen_r.status_code == 201
    assert gen_r.json()["solvable"] is True

    run_r = client.post(
        "/api/v1/gridworld/run",
        json={"map_id": "train-canonical-8x8", "agent_id": "gw_astar", "compare_all": True},
    )
    assert run_r.status_code == 200
    cmp_data = run_r.json()["comparison"]
    assert cmp_data["gw_astar"]["success"] is True
    assert cmp_data["gw_qlearning"]["success"] is True

    tr = client.get("/api/v1/gridworld/training")
    assert tr.status_code == 200
    assert tr.json()["sha256_checksum"]


def test_benchmark_run_and_exports(client: TestClient):
    r = client.post(
        "/api/v1/benchmarks",
        json={
            "name": "API Test Quick Match",
            "game": "connect_four",
            "agent_a": "c4_heuristic",
            "agent_b": "c4_random",
            "matches": 4,
            "seed": 77,
        },
    )
    assert r.status_code == 202
    bid = r.json()["id"]

    # Wait briefly for background job to finish
    data = None
    for _ in range(30):
        poll = client.get(f"/api/v1/benchmarks/{bid}")
        assert poll.status_code == 200
        data = poll.json()
        if data["status"] in ("completed", "failed"):
            break
        time.sleep(0.15)
    assert data is not None and data["status"] == "completed"
    assert data["summary"]["sample_size"] == 4
    assert data["summary"]["alternated_positions"] is True

    for fmt in ("json", "csv", "md"):
        exp = client.get(f"/api/v1/benchmarks/{bid}/export?format={fmt}")
        assert exp.status_code == 200
        assert len(exp.text) > 50


def test_analytics_and_wilson_ci(client: TestClient):
    low, high = wilson_ci_95(8, 10)
    assert 0.45 < low < 0.8 < high < 0.99

    r = client.get("/api/v1/analytics")
    assert r.status_code == 200
    body = r.json()
    assert "algorithm_performance" in body
    assert "product_analytics" in body
