"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  History,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Undo2,
} from "lucide-react";
import { Othello2D } from "@/components/games/Othello2D";
import { ExplainAgentPanel } from "@/components/games/ExplainAgentPanel";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { usePreferences } from "@/components/layout/AppProviders";
import { api } from "@/lib/api";
import { formatAgentLabel, formatMs } from "@/lib/formatters";
import type { AgentDecision, AgentMetadata, OthelloGameState, OthelloReplayFrame } from "@/lib/types";

const Othello3D = dynamic(() => import("@/components/graphics/Othello3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] sm:h-[490px] items-center justify-center rounded-2xl border border-border bg-[#0b1220] text-sm text-text-muted">
      Loading 3D Othello board…
    </div>
  ),
});

export default function OthelloPage() {
  const { graphicsMode, setGraphicsMode, reducedMotion } = usePreferences();
  const [agents, setAgents] = useState<AgentMetadata[]>([]);
  const [mode, setMode] = useState<"human_vs_ai" | "ai_vs_ai" | "human_vs_human">("human_vs_ai");
  const [p1Type, setP1Type] = useState("human");
  const [p2Type, setP2Type] = useState("oth_mcts");
  const [depth, setDepth] = useState(3);
  const [simulations, setSimulations] = useState(140);
  const [seed, setSeed] = useState(42);
  const [speedMs, setSpeedMs] = useState(650);

  const [game, setGame] = useState<OthelloGameState | null>(null);
  const [lastDecision, setLastDecision] = useState<AgentDecision | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiPaused, setAiPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [replayFrames, setReplayFrames] = useState<OthelloReplayFrame[] | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startNewGame = useCallback(
    async (ovMode?: typeof mode, ovP1?: string, ovP2?: string) => {
      setError(null);
      setNotice(null);
      setReplayFrames(null);
      setReplayPlaying(false);
      setAiPaused(false);
      setBusy(true);
      try {
        const m = ovMode ?? mode;
        const p1 = ovP1 ?? (m === "ai_vs_ai" ? (p1Type === "human" ? "oth_heuristic" : p1Type) : "human");
        const p2 = ovP2 ?? (m === "human_vs_human" ? "human" : p2Type === "human" ? "oth_mcts" : p2Type);
        const created = await api.createOthelloGame({
          mode: m,
          player_1_type: p1,
          player_2_type: p2,
          player_1_depth: depth,
          player_2_depth: depth,
          simulations,
          seed,
        });
        setGame(created);
        setLastDecision(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to start Othello game.");
      } finally {
        setBusy(false);
      }
    },
    [mode, p1Type, p2Type, depth, simulations, seed]
  );

  useEffect(() => {
    api
      .listAgents("othello")
      .then((res) => setAgents(res.agents))
      .catch(() => {});
    startNewGame("human_vs_ai", "human", "oth_mcts");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentActor = useMemo(() => {
    if (!game) return "human";
    return game.current_player === 1 ? game.player_1_type : game.player_2_type;
  }, [game]);

  const stepAi = useCallback(async () => {
    if (!game || game.status !== "in_progress" || busy) return;
    const actor = game.current_player === 1 ? game.player_1_type : game.player_2_type;
    if (actor === "human") return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.othelloAgentStep(game.id, {
        depth,
        simulations,
        time_limit_ms: 3500,
        expected_version: game.version,
        include_tree: true,
      });
      setGame(res.game);
      setLastDecision(res.decision);
      if (res.game.last_passed_players?.length) {
        setNotice(`Player ${res.game.last_passed_players[0]} had no legal moves — forced pass.`);
      } else {
        setNotice(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Othello AI move failed.");
      setAiPaused(true);
    } finally {
      setBusy(false);
    }
  }, [game, busy, depth, simulations]);

  useEffect(() => {
    if (!game || replayFrames || game.status !== "in_progress" || busy || aiPaused) return;
    if (currentActor === "human") return;
    timerRef.current = setTimeout(() => {
      stepAi();
    }, game.mode === "ai_vs_ai" ? speedMs : 300);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [game, replayFrames, busy, aiPaused, currentActor, speedMs, stepAi]);

  const handleCellClick = async (row: number, col: number) => {
    if (!game || replayFrames || busy || game.status !== "in_progress" || currentActor !== "human") return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.othelloMove(game.id, row, col, game.version);
      setGame(updated);
      if (updated.last_passed_players?.length) {
        setNotice(`Player ${updated.last_passed_players[0]} had no legal moves — forced pass.`);
      } else {
        setNotice(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Illegal Othello move.");
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (!game || game.moves.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.othelloUndo(game.id);
      setGame(updated);
      setLastDecision(null);
      setNotice(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Undo failed.");
    } finally {
      setBusy(false);
    }
  };

  const openReplay = async () => {
    if (!game) return;
    try {
      const rep = await api.othelloReplay(game.id);
      setReplayFrames(rep.frames);
      setReplayStep(0);
      setReplayPlaying(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load replay.");
    }
  };

  useEffect(() => {
    if (!replayFrames || !replayPlaying) return;
    if (replayStep >= replayFrames.length - 1) {
      setReplayPlaying(false);
      return;
    }
    const t = setTimeout(() => setReplayStep((s) => s + 1), speedMs);
    return () => clearTimeout(t);
  }, [replayFrames, replayPlaying, replayStep, speedMs]);

  const activeFrame = replayFrames ? replayFrames[replayStep] : null;
  const board = activeFrame
    ? activeFrame.board
    : game?.board ?? Array.from({ length: 8 }, () => Array(8).fill(0));
  const p1Count = activeFrame ? activeFrame.p1_count : game?.p1_count ?? 2;
  const p2Count = activeFrame ? activeFrame.p2_count : game?.p2_count ?? 2;
  const lastMove = activeFrame ? activeFrame.last_move : game?.last_move ?? null;
  const displayDecision = activeFrame
    ? activeFrame.decision && "selected_action" in activeFrame.decision
      ? activeFrame.decision
      : null
    : lastDecision;

  const statusText = replayFrames
    ? `Replay · Frame ${replayStep} / ${replayFrames.length - 1}`
    : !game
      ? "Initializing board…"
      : game.status === "player_1_win"
        ? `Black (${formatAgentLabel(game.player_1_type)}) Wins`
        : game.status === "player_2_win"
          ? `White (${formatAgentLabel(game.player_2_type)}) Wins`
          : game.status === "draw"
            ? "Draw (32–32)"
            : `Turn: ${game.current_player === 1 ? "Black (Ring)" : "White (Diamond)"} · ${formatAgentLabel(currentActor)}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone={game?.status === "in_progress" ? "cyan" : game?.status === "draw" ? "warning" : "success"}>
            {statusText}
          </Badge>
          <span className="font-mono-metric text-xs text-text-secondary">
            Black <strong className="text-text-primary">{p1Count}</strong> · White{" "}
            <strong className="text-text-primary">{p2Count}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setGraphicsMode("3d")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                graphicsMode === "3d" ? "bg-accent text-white" : "text-text-secondary"
              }`}
            >
              <Box className="h-3.5 w-3.5" /> 3D
            </button>
            <button
              type="button"
              onClick={() => setGraphicsMode("2d")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                graphicsMode === "2d" ? "bg-accent text-white" : "text-text-secondary"
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" /> 2D
            </button>
          </div>
          <Button variant="secondary" size="sm" onClick={handleUndo} disabled={!game || game.moves.length === 0 || busy || Boolean(replayFrames)}>
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </Button>
          <Button variant="secondary" size="sm" onClick={openReplay} disabled={!game || game.moves.length === 0}>
            <History className="h-3.5 w-3.5" /> Replay
          </Button>
          <Button size="sm" onClick={() => startNewGame()} disabled={busy}>
            <Plus className="h-3.5 w-3.5" /> New Game
          </Button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-xs text-warning">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-error/40 bg-error/10 px-4 py-2 text-xs text-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-4">
          {graphicsMode === "3d" ? (
            <Othello3D
              board={board}
              legalMoves={replayFrames ? [] : game?.legal_moves ?? []}
              lastMove={lastMove}
              interactive={!replayFrames && currentActor === "human"}
              disabled={busy || game?.status !== "in_progress"}
              reducedMotion={reducedMotion}
              onSelectCell={handleCellClick}
              onWebGLFallback={() => setGraphicsMode("2d")}
            />
          ) : (
            <Othello2D
              board={board}
              legalMoves={replayFrames ? [] : game?.legal_moves ?? []}
              legalFlipCounts={game?.legal_flip_counts ?? {}}
              lastMove={lastMove}
              interactive={!replayFrames && currentActor === "human"}
              disabled={busy || game?.status !== "in_progress"}
              onSelectCell={handleCellClick}
            />
          )}

          {replayFrames ? (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => { setReplayPlaying(false); setReplayStep((s) => Math.max(0, s - 1)); }} disabled={replayStep === 0}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button size="sm" onClick={() => setReplayPlaying((p) => !p)}>
                  {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {replayPlaying ? "Pause" : "Play"}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => { setReplayPlaying(false); setReplayStep((s) => Math.min(replayFrames.length - 1, s + 1)); }} disabled={replayStep >= replayFrames.length - 1}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, replayFrames.length - 1)}
                value={replayStep}
                onChange={(e) => { setReplayPlaying(false); setReplayStep(Number(e.target.value)); }}
                className="flex-1 min-w-[120px] accent-[#6D5EF9]"
              />
              <Button variant="ghost" size="sm" onClick={() => setReplayFrames(null)}>
                Exit Replay
              </Button>
            </Card>
          ) : null}

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold">Move History</h3>
              <span className="text-[11px] text-text-muted">{game?.moves.length ?? 0} moves</span>
            </div>
            <div className="mt-2 max-h-48 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] text-text-muted">
                    <th className="py-1.5 pr-2 font-medium">#</th>
                    <th className="py-1.5 pr-2 font-medium">Disc</th>
                    <th className="py-1.5 pr-2 font-medium">Square</th>
                    <th className="py-1.5 pr-2 font-medium">Flips</th>
                    <th className="py-1.5 font-medium">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {(game?.moves ?? []).map((m) => (
                    <tr key={`${m.move_number}-${m.row}-${m.col}`} className="border-b border-border/40 last:border-0">
                      <td className="py-1.5 pr-2 font-mono-metric text-text-muted">{m.move_number}</td>
                      <td className="py-1.5 pr-2">{m.player === 1 ? "Black" : "White"} · {formatAgentLabel(m.actor_id)}</td>
                      <td className="py-1.5 pr-2 font-mono-metric">{"ABCDEFGH"[m.col]}{m.row + 1}</td>
                      <td className="py-1.5 pr-2 font-mono-metric text-success">+{m.flipped?.length ?? 0}</td>
                      <td className="py-1.5 font-mono-metric text-text-secondary">
                        {m.decision && "decision_time_ms" in m.decision ? formatMs(m.decision.decision_time_ms) : "—"}
                      </td>
                    </tr>
                  ))}
                  {!game || game.moves.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-text-muted">
                        Click a highlighted legal square to place the opening move.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="xl:col-span-4 space-y-4">
          <Card className="p-4 sm:p-5 space-y-3 text-xs">
            <h3 className="font-display text-sm font-semibold">Match Configuration</h3>
            <div>
              <label htmlFor="oth-mode" className="mb-1 block text-text-secondary">Mode</label>
              <select
                id="oth-mode"
                value={mode}
                onChange={(e) => {
                  const next = e.target.value as typeof mode;
                  setMode(next);
                  if (next === "ai_vs_ai") {
                    setP1Type("oth_heuristic");
                    setP2Type("oth_mcts");
                  } else if (next === "human_vs_ai") {
                    setP1Type("human");
                    setP2Type("oth_mcts");
                  } else {
                    setP1Type("human");
                    setP2Type("human");
                  }
                }}
                className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
              >
                <option value="human_vs_ai">Human vs AI</option>
                <option value="ai_vs_ai">AI vs AI</option>
                <option value="human_vs_human">Human vs Human</option>
              </select>
            </div>

            {mode === "ai_vs_ai" ? (
              <div>
                <label htmlFor="oth-p1" className="mb-1 block text-text-secondary">Black (First)</label>
                <select id="oth-p1" value={p1Type} onChange={(e) => setP1Type(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary">
                  {agents.map((a) => <option key={a.agent_id} value={a.agent_id}>{a.name}</option>)}
                </select>
              </div>
            ) : null}

            {mode !== "human_vs_human" ? (
              <div>
                <label htmlFor="oth-p2" className="mb-1 block text-text-secondary">White Agent</label>
                <select id="oth-p2" value={p2Type} onChange={(e) => setP2Type(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary">
                  {agents.map((a) => <option key={a.agent_id} value={a.agent_id}>{a.name}</option>)}
                </select>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="oth-sims" className="mb-1 block text-text-secondary">MCTS Sims ({simulations})</label>
                <input id="oth-sims" type="range" min={40} max={300} step={20} value={simulations} onChange={(e) => setSimulations(Number(e.target.value))} className="w-full accent-[#30C5FF]" />
              </div>
              <div>
                <label htmlFor="oth-depth" className="mb-1 block text-text-secondary">α-β Depth ({depth})</label>
                <input id="oth-depth" type="range" min={1} max={4} value={depth} onChange={(e) => setDepth(Number(e.target.value))} className="w-full accent-[#6D5EF9]" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="oth-seed" className="mb-1 block text-text-secondary">Seed</label>
                <input id="oth-seed" type="number" min={0} max={999999} value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-1.5 font-mono-metric text-text-primary" />
              </div>
              {mode === "ai_vs_ai" ? (
                <div>
                  <label htmlFor="oth-speed" className="mb-1 block text-text-secondary">Speed ({speedMs}ms)</label>
                  <input id="oth-speed" type="range" min={250} max={1800} step={50} value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} className="w-full accent-[#30C5FF]" />
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button className="flex-1" size="sm" onClick={() => startNewGame()} disabled={busy}>
                <RotateCcw className="h-3.5 w-3.5" /> Start Match
              </Button>
              {mode === "ai_vs_ai" && game?.status === "in_progress" ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => setAiPaused((p) => !p)}>
                    {aiPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {aiPaused ? "Resume" : "Pause"}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={stepAi} disabled={busy}>
                    <SkipForward className="h-3.5 w-3.5" /> Step
                  </Button>
                </>
              ) : null}
            </div>
          </Card>

          <ExplainAgentPanel
            decision={displayDecision}
            emptyHint="Play a move against MCTS (UCT), Alpha-Beta, Strategic Heuristic, or Greedy Flips to inspect root visits, rollout estimates, flipped discs, and latency."
          />
        </div>
      </div>
    </div>
  );
}
