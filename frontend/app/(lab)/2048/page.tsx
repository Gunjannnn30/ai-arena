"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  History,
  Pause,
  Play,
  Plus,
  SkipForward,
  Undo2,
} from "lucide-react";
import { Game2048Board } from "@/components/games/Game2048Board";
import { ExplainAgentPanel } from "@/components/games/ExplainAgentPanel";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import type { AgentDecision, AgentMetadata, Game2048State, Replay2048Frame } from "@/lib/types";

export default function Game2048Page() {
  const [agents, setAgents] = useState<AgentMetadata[]>([]);
  const [agentId, setAgentId] = useState("g2048_expectimax");
  const [depth, setDepth] = useState(2);
  const [seed, setSeed] = useState(42);
  const [speedMs, setSpeedMs] = useState(380);
  const [bestScore, setBestScore] = useState(0);

  const [game, setGame] = useState<Game2048State | null>(null);
  const [lastDecision, setLastDecision] = useState<AgentDecision | null>(null);
  const [autoplay, setAutoplay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [replayFrames, setReplayFrames] = useState<Replay2048Frame[] | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = Number(localStorage.getItem("ai-arena-2048-best") || "0");
      if (stored > 0) setBestScore(stored);
    } catch {
      // ignore
    }
  }, []);

  const updateBest = (score: number) => {
    setBestScore((prev) => {
      if (score > prev) {
        try {
          localStorage.setItem("ai-arena-2048-best", String(score));
        } catch {
          // ignore
        }
        return score;
      }
      return prev;
    });
  };

  const startNewGame = useCallback(async () => {
    setError(null);
    setAutoplay(false);
    setReplayFrames(null);
    setReplayPlaying(false);
    setBusy(true);
    try {
      const g = await api.create2048Game({
        mode: "human",
        agent_id: agentId,
        depth,
        seed,
        prob_two: 0.9,
      });
      setGame(g);
      setLastDecision(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start 2048 game.");
    } finally {
      setBusy(false);
    }
  }, [agentId, depth, seed]);

  useEffect(() => {
    api
      .listAgents("2048")
      .then((res) => setAgents(res.agents))
      .catch(() => {});
    startNewGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMove = useCallback(
    async (dir: "up" | "down" | "left" | "right") => {
      if (!game || replayFrames || busy || game.status === "game_over") return;
      if (!game.legal_moves.includes(dir)) return;
      setAutoplay(false);
      setBusy(true);
      setError(null);
      try {
        const updated = await api.move2048(game.id, dir, game.version);
        setGame(updated);
        updateBest(updated.score);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Move rejected.");
      } finally {
        setBusy(false);
      }
    },
    [game, replayFrames, busy]
  );

  // Keyboard arrows / WASD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const keyMap: Record<string, "up" | "down" | "left" | "right"> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
        w: "up",
        W: "up",
        s: "down",
        S: "down",
        a: "left",
        A: "left",
        d: "right",
        D: "right",
      };
      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        handleMove(dir);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleMove]);

  const stepAi = useCallback(async () => {
    if (!game || replayFrames || busy || game.status === "game_over") return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.agentStep2048(game.id, {
        agent_id: agentId,
        depth,
        time_limit_ms: 1500,
        expected_version: game.version,
        include_tree: true,
      });
      setGame(res.game);
      setLastDecision(res.decision);
      updateBest(res.game.score);
      if (res.game.status === "game_over") setAutoplay(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI step failed.");
      setAutoplay(false);
    } finally {
      setBusy(false);
    }
  }, [game, replayFrames, busy, agentId, depth]);

  useEffect(() => {
    if (!autoplay || !game || replayFrames || busy || game.status === "game_over") return;
    timerRef.current = setTimeout(() => {
      stepAi();
    }, speedMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [autoplay, game, replayFrames, busy, speedMs, stepAi]);

  const handleUndo = async () => {
    if (!game || game.move_count === 0 || busy) return;
    setAutoplay(false);
    setBusy(true);
    try {
      const updated = await api.undo2048(game.id);
      setGame(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Undo failed.");
    } finally {
      setBusy(false);
    }
  };

  const openReplay = async () => {
    if (!game) return;
    setAutoplay(false);
    try {
      const rep = await api.replay2048(game.id);
      setReplayFrames(rep.frames);
      setReplayStep(0);
      setReplayPlaying(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Replay failed.");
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
    : game?.board ?? Array.from({ length: 4 }, () => Array(4).fill(0));
  const score = activeFrame ? activeFrame.score : game?.score ?? 0;
  const highest = activeFrame ? activeFrame.highest_tile : game?.highest_tile ?? 0;
  const displayDecision = activeFrame
    ? activeFrame.decision && "selected_action" in activeFrame.decision
      ? activeFrame.decision
      : null
    : lastDecision;

  return (
    <div className="space-y-5">
      {/* Header Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={game?.status === "game_over" ? "error" : game?.won_2048 ? "success" : "cyan"}>
            {replayFrames
              ? `Replay · Step ${replayStep}/${replayFrames.length - 1}`
              : game?.status === "game_over"
                ? "Game Over"
                : game?.won_2048
                  ? "Reached 2048! Keep playing"
                  : "In Progress"}
          </Badge>
          <span className="font-mono-metric text-xs text-text-muted">Seed {game?.seed ?? seed} · p(2)=0.9</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleUndo} disabled={!game || game.move_count === 0 || busy || Boolean(replayFrames)}>
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </Button>
          <Button variant="secondary" size="sm" onClick={openReplay} disabled={!game || game.move_count === 0}>
            <History className="h-3.5 w-3.5" /> Replay
          </Button>
          <Button size="sm" onClick={startNewGame} disabled={busy}>
            <Plus className="h-3.5 w-3.5" /> New Game
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-error/40 bg-error/10 px-4 py-2 text-xs text-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-4">
          {/* Score Strip */}
          <div className="mx-auto grid max-w-[440px] grid-cols-4 gap-2.5 text-center">
            <div className="card-surface p-2.5">
              <div className="text-[10px] uppercase text-text-muted">Score</div>
              <div className="font-mono-metric text-base font-semibold text-accent-secondary">{score.toLocaleString()}</div>
            </div>
            <div className="card-surface p-2.5">
              <div className="text-[10px] uppercase text-text-muted">Best</div>
              <div className="font-mono-metric text-base font-semibold text-success">{bestScore.toLocaleString()}</div>
            </div>
            <div className="card-surface p-2.5">
              <div className="text-[10px] uppercase text-text-muted">Max Tile</div>
              <div className="font-mono-metric text-base font-semibold text-warning">{highest}</div>
            </div>
            <div className="card-surface p-2.5">
              <div className="text-[10px] uppercase text-text-muted">Moves</div>
              <div className="font-mono-metric text-base font-semibold">{game?.move_count ?? 0}</div>
            </div>
          </div>

          <Game2048Board
            board={board}
            legalMoves={replayFrames ? [] : game?.legal_moves ?? []}
            disabled={busy || Boolean(replayFrames) || game?.status === "game_over"}
            onMove={handleMove}
          />

          {replayFrames ? (
            <Card className="mx-auto flex max-w-[520px] flex-wrap items-center justify-between gap-3 p-3.5">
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
                className="flex-1 min-w-[100px] accent-[#6D5EF9]"
              />
              <Button variant="ghost" size="sm" onClick={() => setReplayFrames(null)}>
                Exit Replay
              </Button>
            </Card>
          ) : null}
        </div>

        {/* Right: AI Control + Expectimax Explain */}
        <div className="xl:col-span-4 space-y-4">
          <Card className="p-4 sm:p-5 space-y-3 text-xs">
            <h3 className="font-display text-sm font-semibold">AI Controls (Expectimax & Baselines)</h3>
            <div>
              <label htmlFor="g2-agent" className="mb-1 block text-text-secondary">AI Agent</label>
              <select
                id="g2-agent"
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
              >
                {agents.length > 0 ? (
                  agents.map((a) => (
                    <option key={a.agent_id} value={a.agent_id}>{a.name}</option>
                  ))
                ) : (
                  <option value="g2048_expectimax">Expectimax Search</option>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="g2-depth" className="mb-1 block text-text-secondary">Depth ({depth})</label>
                <input id="g2-depth" type="range" min={1} max={3} value={depth} onChange={(e) => setDepth(Number(e.target.value))} className="w-full accent-[#6D5EF9]" />
              </div>
              <div>
                <label htmlFor="g2-seed" className="mb-1 block text-text-secondary">Seed</label>
                <input id="g2-seed" type="number" min={0} max={999999} value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-1.5 font-mono-metric text-text-primary" />
              </div>
            </div>

            <div>
              <label htmlFor="g2-speed" className="mb-1 block text-text-secondary">Autoplay Speed ({speedMs} ms)</label>
              <input id="g2-speed" type="range" min={150} max={1200} step={50} value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} className="w-full accent-[#30C5FF]" />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button className="flex-1" size="sm" onClick={() => setAutoplay((p) => !p)} disabled={!game || game.status === "game_over" || Boolean(replayFrames)}>
                {autoplay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {autoplay ? "Pause AI" : "AI Autoplay"}
              </Button>
              <Button variant="secondary" size="sm" onClick={stepAi} disabled={!game || busy || game.status === "game_over" || Boolean(replayFrames)}>
                <SkipForward className="h-3.5 w-3.5" /> Step
              </Button>
            </div>
            <p className="text-[11px] text-text-muted">
              Expectimax evaluates <strong>decision nodes</strong> (max over slides) alternating with{" "}
              <strong>chance nodes</strong> (90% tile 2, 10% tile 4) — not ordinary minimax.
            </p>
          </Card>

          <ExplainAgentPanel
            decision={displayDecision}
            emptyHint="Click Step or AI Autoplay to inspect Expectimax expected direction values, decision nodes, chance nodes, and whether empty-cell capping was applied."
          />
        </div>
      </div>
    </div>
  );
}
