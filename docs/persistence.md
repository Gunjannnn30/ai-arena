# Persistence, Cold Starts & Signed Snapshot Architecture

AI Arena supports two deployment persistence modes without requiring code changes:

| Mode | Active Game State | Benchmark Runs & History | Survives Cold Starts / Redeploys? |
|---|---|---|---|
| **Local Dev (SQLite)** | `backend/ai_arena.db` | `backend/ai_arena.db` | Yes (local disk) |
| **Vercel Serverless (No Postgres)** | In-memory cache + **HMAC-SHA256 v2 signed snapshots** (`X-Game-Token`) | Ephemeral `/tmp/ai_arena.db` + re-seeded baselines | Active games survive container hops via signed tokens; custom benchmark runs reset on cold start |
| **Production PostgreSQL (`DATABASE_URL`)** | PostgreSQL tables | PostgreSQL tables | **Yes — fully durable** |

## Signed Snapshot Security (v2 Envelope)
Every token carries:
- `v`: Schema version (`2`; v1 accepted read-only for backward compatibility with Connect Four tokens)
- `game`: Game identifier (`connect_four`, `othello`, `2048`)
- `sid`: HMAC-hashed anonymous session identifier (prevents cross-session reuse)
- `iat` / `exp`: Issued-at and expiration timestamps (72h default TTL)
- `moves`: Compact move list replayed through the authoritative rules engine upon rehydration

### Honest Limitation
Cryptographic signing prevents **tampering** and **cross-session replay**, but **cannot by itself prevent a client from replaying an earlier valid snapshot token (rollback)** when no shared durable database exists. Operations requiring strict single-execution history must attach a managed PostgreSQL `DATABASE_URL` (e.g., Render Postgres, Neon, or Supabase).
