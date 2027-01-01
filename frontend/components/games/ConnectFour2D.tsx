"use client";

import React, { useMemo, useState } from "react";
import { clsx } from "clsx";

const COLS = 7;

export interface ConnectFour2DProps {
  board: number[][];
  winningCells?: number[][];
  lastMove?: { row: number; col: number; player: number } | null;
  currentPlayer?: 1 | 2;
  legalMoves?: number[];
  interactive?: boolean;
  disabled?: boolean;
  onSelectColumn?: (col: number) => void;
}

export function ConnectFour2D({
  board,
  winningCells = [],
  lastMove = null,
  currentPlayer = 1,
  legalMoves = [0, 1, 2, 3, 4, 5, 6],
  interactive = true,
  disabled = false,
  onSelectColumn,
}: ConnectFour2DProps) {
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const winSet = useMemo(() => new Set(winningCells.map(([r, c]) => `${r},${c}`)), [winningCells]);

  return (
    <div className="w-full rounded-2xl border border-border bg-[#0c1424] p-3 sm:p-5">
      {/* Column action buttons (keyboard + screen reader accessible) */}
      <div className="mb-2.5 grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {Array.from({ length: COLS }).map((_, col) => {
          const isLegal = legalMoves.includes(col);
          const active = interactive && !disabled && isLegal;
          return (
            <button
              key={`btn-col-${col}`}
              type="button"
              disabled={!active}
              aria-label={`Drop piece in column ${col + 1}`}
              onMouseEnter={() => active && setHoveredCol(col)}
              onMouseLeave={() => setHoveredCol(null)}
              onFocus={() => active && setHoveredCol(col)}
              onBlur={() => setHoveredCol(null)}
              onClick={() => active && onSelectColumn?.(col)}
              className={clsx(
                "flex h-9 items-center justify-center rounded-lg border text-xs font-mono-metric font-semibold transition-colors",
                active
                  ? hoveredCol === col
                    ? currentPlayer === 1
                      ? "border-accent bg-accent/25 text-white cursor-pointer"
                      : "border-warning bg-warning/25 text-white cursor-pointer"
                    : "border-border bg-surface text-text-secondary hover:text-text-primary cursor-pointer"
                  : "border-border/50 bg-bg/40 text-text-muted/50 cursor-not-allowed"
              )}
            >
              {col + 1}
            </button>
          );
        })}
      </div>

      {/* Tactile recessed grid */}
      <div
        role="grid"
        aria-label="Connect Four board, 6 rows by 7 columns"
        className="grid grid-cols-7 gap-1.5 rounded-xl border border-border/80 bg-[#142036] p-2 sm:gap-2.5 sm:p-3"
      >
        {board.map((rowArr, r) =>
          rowArr.map((cell, c) => {
            const isWin = winSet.has(`${r},${c}`);
            const isLast = lastMove?.row === r && lastMove?.col === c;
            const isColHover = hoveredCol === c && interactive && !disabled && legalMoves.includes(c);
            const cellLabel =
              cell === 1
                ? `Row ${r + 1}, Column ${c + 1}: Player 1 (Violet Ring)`
                : cell === 2
                  ? `Row ${r + 1}, Column ${c + 1}: Player 2 (Amber Diamond)`
                  : `Row ${r + 1}, Column ${c + 1}: Empty`;

            return (
              <div
                key={`cell-${r}-${c}`}
                role="gridcell"
                aria-label={cellLabel}
                onMouseEnter={() => interactive && !disabled && legalMoves.includes(c) && setHoveredCol(c)}
                onMouseLeave={() => setHoveredCol(null)}
                onClick={() => interactive && !disabled && legalMoves.includes(c) && onSelectColumn?.(c)}
                className={clsx(
                  "relative flex aspect-square items-center justify-center rounded-full border transition-all",
                  cell === 0
                    ? isColHover
                      ? "border-accent-secondary/60 bg-[#0b1220] cursor-pointer"
                      : "border-border/60 bg-[#0a101d]"
                    : cell === 1
                      ? "border-[#998eff] bg-accent shadow-inner"
                      : "border-[#ffd985] bg-warning shadow-inner",
                  isWin && "ring-2 ring-accent-secondary ring-offset-2 ring-offset-[#142036]",
                  isLast && !isWin && "ring-2 ring-white/70"
                )}
              >
                {/* CVD-safe markings */}
                {cell === 1 ? (
                  <span className="h-[46%] w-[46%] rounded-full border-[3px] border-[#e6e3ff]" aria-hidden="true" />
                ) : cell === 2 ? (
                  <span
                    className="h-[34%] w-[34%] rotate-45 rounded-[2px] bg-[#fff5d6]"
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-accent">
              <span className="h-2 w-2 rounded-full border border-[#e6e3ff]" />
            </span>
            Player 1 (Ring)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-warning">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#fff5d6]" />
            </span>
            Player 2 (Diamond)
          </span>
        </div>
        <span className="text-text-muted">Keys 1–7 drop directly into a column</span>
      </div>
    </div>
  );
}
