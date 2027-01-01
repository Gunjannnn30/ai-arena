"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Box, Grid2X2, RotateCcw } from "lucide-react";
import { ConnectFour2D } from "@/components/games/ConnectFour2D";
import { createShowcaseBoard, findWinCells, getDropRow } from "@/lib/connect-four-local";
import { usePreferences } from "@/components/layout/AppProviders";

const ConnectFour3D = dynamic(() => import("@/components/graphics/ConnectFour3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] sm:h-[420px] items-center justify-center rounded-2xl border border-border bg-[#0b1220] text-sm text-text-muted">
      Loading 3D studio board…
    </div>
  ),
});

export function HeroShowcase() {
  const { reducedMotion } = usePreferences();
  const initial = createShowcaseBoard();
  const [board, setBoard] = useState<number[][]>(initial.board);
  const [player, setPlayer] = useState<1 | 2>(1);
  const [winCells, setWinCells] = useState<number[][]>(initial.winningCells);
  const [lastMove, setLastMove] = useState<{ row: number; col: number; player: number } | null>(
    initial.lastMove
  );
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  const [moves, setMoves] = useState(10);
  const [hasInteracted, setHasInteracted] = useState(false);

  const legalMoves = winCells.length
    ? []
    : Array.from({ length: 7 }, (_, c) => c).filter((c) => board[0][c] === 0);

  const handleDrop = (col: number) => {
    if (winCells.length > 0) return;
    const row = getDropRow(board, col);
    if (row === null) return;
    setHasInteracted(true);
    const next = board.map((r) => [...r]);
    next[row][col] = player;
    const w = findWinCells(next, row, col, player);
    setBoard(next);
    setLastMove({ row, col, player });
    setWinCells(w);
    setMoves((m) => m + 1);
    setPlayer(player === 1 ? 2 : 1);
  };

  const handleReset = () => {
    const fresh = createShowcaseBoard();
    setBoard(fresh.board);
    setWinCells([]);
    setLastMove(fresh.lastMove);
    setPlayer(1);
    setMoves(10);
  };

  return (
    <div className="relative">
      {/* Subtle floating telemetry header */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 rounded-full border border-border bg-surface/90 px-3 py-1 backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-accent-secondary" />
          <span className="font-mono-metric text-text-secondary">
            Interactive Preview · Ply {moves}
          </span>
          {winCells.length > 0 ? (
            <span className="font-semibold text-success">
              · Player {lastMove?.player} connected 4!
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setMode("3d")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
              mode === "3d" ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Box className="h-3 w-3" /> 3D
          </button>
          <button
            type="button"
            onClick={() => setMode("2d")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
              mode === "2d" ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Grid2X2 className="h-3 w-3" /> 2D
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset preview board"
            aria-label="Reset preview board"
            className="inline-flex items-center rounded-md px-1.5 py-1 text-text-secondary hover:text-text-primary cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {mode === "3d" ? (
        <ConnectFour3D
          board={board}
          winningCells={winCells}
          lastMove={lastMove}
          currentPlayer={player}
          legalMoves={legalMoves}
          interactive
          disabled={winCells.length > 0}
          onSelectColumn={handleDrop}
          reducedMotion={reducedMotion}
          initialPreset="iso"
          compact
          instantPieces={!hasInteracted}
          onWebGLFallback={() => setMode("2d")}
        />
      ) : (
        <ConnectFour2D
          board={board}
          winningCells={winCells}
          lastMove={lastMove}
          currentPlayer={player}
          legalMoves={legalMoves}
          interactive
          disabled={winCells.length > 0}
          onSelectColumn={handleDrop}
        />
      )}

      <p className="mt-2 text-center text-[11px] text-text-muted">
        Click any column to drop a piece in this local sandbox preview. Launch Arena for server-authoritative
        AI games and decision trees.
      </p>
    </div>
  );
}
