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
import { ConnectFour2D } from "@/components/games/ConnectFour2D";
import { ExplainAgentPanel } from "@/components/games/ExplainAgentPanel";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { usePreferences } from "@/components/layout/AppProviders";
import { api } from "@/lib/api";
import { formatAgentLabel, formatMs } from "@/lib/formatters";
import type { AgentDecision, AgentMetadata, GameState, ReplayFrame } from "@/lib/types";

const ConnectFour3D = dynamic(() => import("@/components/graphics/ConnectFour3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[400px] sm:h-[490px] items-center justify-center rounded-2xl border border-border bg-[#0b1220] text-sm text-text-muted">
      Loading 3D studio board…
    </div>
  ),
});

export default function ConnectFourPage() {
  const { graphicsMode, setGraphicsMode, reducedMotion } = usePreferences();
  const [agents, setAgents] = useState<AgentMetadata[]>([]);
  const [mode, setMode] = useState<"human_vs_ai" | "ai_vs_ai" | "human_vs_human">("human_vs_ai");
  const [p1Type, setP1Type] = useState("human");
  const [p2Type, setP2Type] = useState("c4_alphabeta");
  const [depth, setDepth] = useState(3);
  const [seed, setSeed] = useState(42);
  const [speedMs, setSpeedMs] = useState(650);

  const [game, setGame] = useState<GameState | null>(null);
  const [lastDecision, setLastDecision] = useState<AgentDecision | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiPaused, setAiPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  // Replay state
  const [replayFrames, setReplayFrames] = useState<ReplayFrame[] | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);

  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startNewGame = useCallback(
    async (overrideMode?: typeof mode, ovP1?: string, ovP2?: string) => {
      setError(null);
      setReplayFrames(null);
      setReplayPlaying(false);
      setAiPaused(false);
      setBusy(true);
      try {
        const m = overrideMode ?? mode;
        const player1 = ovP1 ?? (m === "ai_vs_ai" ? (p1Type === "human" ? "c4_heuristic" : p1Type) : "human");
        const player2 =
          ovP2 ??
          (m === "human_vs_human"
            ? "human"
            : p2Type === "human"
              ? "c4_alphabeta"
              : p2Type);
        const created = await api.createGame({
          mode: m,
          player_1_type: player1,
          player_2_type: player2,
          player_1_depth: depth,
          player_2_depth: depth,
          seed,
        });
        setGame(created);
        setLastDecision(null);
        setAnnouncement(`New ${m.replaceAll("_", " ")} game started. Player 1 to move.`);
        api.trackEvent("agent_selected", { agent_id: player2, mode: m });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to start game.");
      } finally {
        setBusy(false);
      }
    },
    [mode, p1Type, p2Type, depth, seed]
  );

  useEffect(() => {
    api
      .listAgents("connect_four")
      .then((res) => setAgents(res.agents))
      .catch(() => {});
    startNewGame("human_vs_ai", "human", "c4_alphabeta");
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
      const res = await api.agentStep(game.id, {
        depth,
        time_limit_ms: 2500,
        expected_version: game.version,
        include_tree: true,
      });
      setGame(res.game);
      setLastDecision(res.decision);
      const colNum = Number(res.decision.selected_action) + 1;
      setAnnouncement(
        `${formatAgentLabel(actor)} dropped in column ${colNum} (${res.decision.nodes_expanded} nodes).`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI step failed.");
      setAiPaused(true);
    } finally {
      setBusy(false);
    }
  }, [game, busy, depth]);

  // Automatic AI turn trigger (Human vs AI reply OR AI vs AI loop)
  useEffect(() => {
    if (!game || replayFrames || game.status !== "in_progress" || busy || aiPaused) return;
    if (currentActor === "human") return;

    const delay = game.mode === "ai_vs_ai" ? speedMs : 280;
    aiTimerRef.current = setTimeout(() => {
      stepAi();
    }, delay);
    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, [game, replayFrames, busy, aiPaused, currentActor, speedMs, stepAi]);

  const handleHumanDrop = useCallback(
    async (col: number) => {
      if (!game || replayFrames || busy || game.status !== "in_progress") return;
      if (currentActor !== "human") return;
      if (!game.legal_moves.includes(col)) return;
      setBusy(true);
      setError(null);
      try {
        const updated = await api.makeMove(game.id, col, game.version);
        setGame(updated);
        setAnnouncement(`Player ${game.current_player} dropped in column ${col + 1}.`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Move rejected by server.");
      } finally {
        setBusy(false);
      }
    },
    [game, replayFrames, busy, currentActor]
  );

  // Keyboard shortcuts 1-7 for dropping discs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key >= "1" && e.key <= "7") {
        handleHumanDrop(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleHumanDrop]);

  const handleUndo = async () => {
    if (!game || game.move_count === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.undoMove(game.id);
      setGame(updated);
      setLastDecision(null);
      setAnnouncement("Undid last move.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Undo failed.");
    } finally {
      setBusy(false);
    }
  };

  const openReplay = async () => {
    if (!game) return;
    setError(null);
    try {
      const data = await api.getReplay(game.id);
      setReplayFrames(data.frames);
      setReplayStep(0);
      setReplayPlaying(false);
      api.trackEvent("replay_opened", { game_id: game.id, total_steps: data.total_steps });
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
  const displayBoard = activeFrame
    ? activeFrame.board
    : game?.board ?? Array.from({ length: 6 }, () => Array(7).fill(0));
  const displayWin = activeFrame ? activeFrame.winning_cells : game?.winning_cells ?? [];
  const lastMoveRaw = activeFrame
    ? activeFrame.last_move
    : game && game.moves.length > 0
      ? game.moves[game.moves.length - 1]
      : null;
  const displayLastMove = lastMoveRaw
    ? { row: lastMoveRaw.row, col: lastMoveRaw.col, player: lastMoveRaw.player }
    : null;
  const displayDecision = activeFrame
    ? activeFrame.decision && "selected_action" in activeFrame.decision
      ? activeFrame.decision
      : null
    : lastDecision;

  const statusText = useMemo(() => {
    if (replayFrames) return `Replay · Frame ${replayStep} / ${replayFrames.length - 1}`;
    if (!game) return "Initializing board…";
    if (game.status === "player_1_win") return `Player 1 (${formatAgentLabel(game.player_1_type)}) Wins`;
    if (game.status === "player_2_win") return `Player 2 (${formatAgentLabel(game.player_2_type)}) Wins`;
    if (game.status === "draw") return "Draw — Board Full";
    return `Turn: Player ${game.current_player} (${formatAgentLabel(currentActor)})`;
  }, [game, replayFrames, replayStep, currentActor]);

  const selectableAiAgents = agents.filter((a) => a.available);

  return (
    <div className="space-y-5">
      {/* Live region for screen readers */}
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge
            tone={
              game?.status === "in_progress"
                ? "cyan"
                : game?.status === "draw"
                  ? "warning"
                  : game
                    ? "success"
                    : "neutral"
            }
          >
            {statusText}
          </Badge>
          {game ? (
            <span className="font-mono-metric text-xs text-text-muted">
              Ply {game.move_count} · Seed {game.seed}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => {
                setGraphicsMode("3d");
                api.trackEvent("graphics_mode_selected", { mode: "3d", game: "connect_four" });
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                graphicsMode === "3d" ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Box className="h-3.5 w-3.5" /> 3D
            </button>
            <button
              type="button"
              onClick={() => {
                setGraphicsMode("2d");
                api.trackEvent("graphics_mode_selected", { mode: "2d", game: "connect_four" });
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                graphicsMode === "2d" ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" /> 2D
            </button>
          </div>
          <Button variant="secondary" size="sm" onClick={handleUndo} disabled={!game || game.move_count === 0 || busy || Boolean(replayFrames)}>
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </Button>
          <Button variant="secondary" size="sm" onClick={openReplay} disabled={!game || game.move_count === 0}>
            <History className="h-3.5 w-3.5" /> Replay
          </Button>
          <Button size="sm" onClick={() => startNewGame()} disabled={busy}>
            <Plus className="h-3.5 w-3.5" /> New Game
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-error/40 bg-error/10 px-4 py-2.5 text-xs text-error">
          {error}
        </div>
      ) : null}

      {/* Main Workspace Grid */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Board Area */}
        <div className="xl:col-span-8 space-y-4">
          {graphicsMode === "3d" ? (
            <ConnectFour3D
              board={displayBoard}
              winningCells={displayWin}
              lastMove={displayLastMove}
              currentPlayer={game?.current_player ?? 1}
              legalMoves={replayFrames ? [] : game?.legal_moves ?? []}
              interactive={!replayFrames && currentActor === "human"}
              disabled={busy || game?.status !== "in_progress"}
              onSelectColumn={handleHumanDrop}
              reducedMotion={reducedMotion}
              initialPreset="front"
              onWebGLFallback={() => setGraphicsMode("2d")}
            />
          ) : (
            <ConnectFour2D
              board={displayBoard}
              winningCells={displayWin}
              lastMove={displayLastMove}
              currentPlayer={game?.current_player ?? 1}
              legalMoves={replayFrames ? [] : game?.legal_moves ?? []}
              interactive={!replayFrames && currentActor === "human"}
              disabled={busy || game?.status !== "in_progress"}
              onSelectColumn={handleHumanDrop}
            />
          )}

          {/* Replay Bar */}
          {replayFrames ? (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayStep((s) => Math.max(0, s - 1));
                  }}
                  disabled={replayStep === 0}
                  aria-label="Step backward"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  onClick={() => setReplayPlaying((p) => !p)}
                  aria-label={replayPlaying ? "Pause replay" : "Play replay"}
                >
                  {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {replayPlaying ? "Pause" : "Play"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayStep((s) => Math.min(replayFrames.length - 1, s + 1));
                  }}
                  disabled={replayStep >= replayFrames.length - 1}
                  aria-label="Step forward"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0, replayFrames.length - 1)}
                value={replayStep}
                onChange={(e) => {
                  setReplayPlaying(false);
                  setReplayStep(Number(e.target.value));
                }}
                aria-label="Replay frame slider"
                className="flex-1 min-w-[120px] accent-[#6D5EF9]"
              />

              <Button variant="ghost" size="sm" onClick={() => setReplayFrames(null)}>
                Exit Replay
              </Button>
            </Card>
          ) : null}

          {/* Move History Timeline */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold">Move History & Telemetry</h3>
              <span className="text-[11px] text-text-muted">{game?.moves.length ?? 0} moves</span>
            </div>
            <div className="mt-3 max-h-52 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] text-text-muted">
                    <th className="py-1.5 pr-2 font-medium">#</th>
                    <th className="py-1.5 pr-2 font-medium">Player</th>
                    <th className="py-1.5 pr-2 font-medium">Col</th>
                    <th className="py-1.5 pr-2 font-medium">Nodes</th>
                    <th className="py-1.5 pr-2 font-medium">Pruned</th>
                    <th className="py-1.5 font-medium">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {(game?.moves ?? []).map((m) => (
                    <tr key={m.move_number} className="border-b border-border/40 last:border-0">
                      <td className="py-1.5 pr-2 font-mono-metric text-text-muted">{m.move_number}</td>
                      <td className="py-1.5 pr-2">
                        <span className={m.player === 1 ? "text-[#b4abff]" : "text-warning"}>
                          P{m.player} · {formatAgentLabel(m.actor_id)}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2 font-mono-metric">{m.col + 1}</td>
                      <td className="py-1.5 pr-2 font-mono-metric">{m.nodes_expanded.toLocaleString()}</td>
                      <td className="py-1.5 pr-2 font-mono-metric text-success">{m.nodes_pruned.toLocaleString()}</td>
                      <td className="py-1.5 font-mono-metric text-text-secondary">
                        {m.actor_id === "human" ? "—" : formatMs(m.decision_time_ms)}
                      </td>
                    </tr>
                  ))}
                  {!game || game.moves.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-text-muted">
                        Drop a piece in columns 1–7 to begin recording telemetry.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Right Panel: Config + Explain Agent */}
        <div className="xl:col-span-4 space-y-4">
          <Card className="p-4 sm:p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold">Match Configuration</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="c4-mode" className="mb-1 block text-text-secondary">
                  Game Mode
                </label>
                <select
                  id="c4-mode"
                  value={mode}
                  onChange={(e) => {
                    const next = e.target.value as typeof mode;
                    setMode(next);
                    if (next === "ai_vs_ai") {
                      setP1Type("c4_minimax");
                      setP2Type("c4_alphabeta");
                    } else if (next === "human_vs_ai") {
                      setP1Type("human");
                      setP2Type("c4_alphabeta");
                    } else {
                      setP1Type("human");
                      setP2Type("human");
                    }
                  }}
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                >
                  <option value="human_vs_ai">Human vs AI</option>
                  <option value="ai_vs_ai">AI vs AI</option>
                  <option value="human_vs_human">Human vs Human (Local)</option>
                </select>
              </div>

              {mode === "ai_vs_ai" ? (
                <div>
                  <label htmlFor="c4-p1" className="mb-1 block text-text-secondary">
                    Player 1 Agent (Violet Ring)
                  </label>
                  <select
                    id="c4-p1"
                    value={p1Type}
                    onChange={(e) => setP1Type(e.target.value)}
                    className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                  >
                    {selectableAiAgents.map((a) => (
                      <option key={a.agent_id} value={a.agent_id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {mode !== "human_vs_human" ? (
                <div>
                  <label htmlFor="c4-p2" className="mb-1 block text-text-secondary">
                    Player 2 Agent (Amber Diamond)
                  </label>
                  <select
                    id="c4-p2"
                    value={p2Type}
                    onChange={(e) => setP2Type(e.target.value)}
                    className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                  >
                    {selectableAiAgents.map((a) => (
                      <option key={a.agent_id} value={a.agent_id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="c4-depth" className="mb-1 block text-text-secondary">
                    Search Depth ({depth})
                  </label>
                  <input
                    id="c4-depth"
                    type="range"
                    min={1}
                    max={5}
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value))}
                    className="w-full accent-[#6D5EF9]"
                  />
                </div>
                <div>
                  <label htmlFor="c4-seed" className="mb-1 block text-text-secondary">
                    Seed
                  </label>
                  <input
                    id="c4-seed"
                    type="number"
                    min={0}
                    max={999999}
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-1.5 font-mono-metric text-text-primary"
                  />
                </div>
              </div>

              {mode === "ai_vs_ai" ? (
                <div>
                  <label htmlFor="c4-speed" className="mb-1 block text-text-secondary">
                    AI Playback Speed ({speedMs} ms)
                  </label>
                  <input
                    id="c4-speed"
                    type="range"
                    min={200}
                    max={2000}
                    step={50}
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="w-full accent-[#30C5FF]"
                  />
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button className="flex-1" size="sm" onClick={() => startNewGame()} disabled={busy}>
                <RotateCcw className="h-3.5 w-3.5" /> Start Match
              </Button>
              {mode === "ai_vs_ai" && game?.status === "in_progress" ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setAiPaused((p) => !p)}
                  >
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

          <ExplainAgentPanel decision={displayDecision} />
        </div>
      </div>
    </div>
  );
}
