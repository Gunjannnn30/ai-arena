"use client";

import React, { useMemo } from "react";
import { clsx } from "clsx";

const SIZE = 8;

export interface Othello2DProps {
  board: number[][];
  legalMoves?: number[][];
  legalFlipCounts?: Record<string, number>;
  lastMove?: { row: number; col: number } | null;
  interactive?: boolean;
  disabled?: boolean;
  onSelectCell?: (row: number, col: number) => void;
}

export function Othello2D({
  board,
  legalMoves = [],
  legalFlipCounts = {},
  lastMove = null,
  interactive = true,
  disabled = false,
  onSelectCell,
}: Othello2DProps) {
  const legalSet = useMemo(() => new Set(legalMoves.map(([r, c]) => `${r},${c}`)), [legalMoves]);

  return (
    <div className="rounded-2xl border border-border bg-[#0c1b1d] p-3 sm:p-5">
      <div className="mx-auto max-w-[520px]">
        {/* Column headers A-H */}
        <div className="mb-1 grid grid-cols-8 pl-5 text-center font-mono-metric text-[11px] text-text-muted">
          {"ABCDEFGH".split("").map((ch) => (
            <span key={ch}>{ch}</span>
          ))}
        </div>

        <div className="flex gap-1.5">
          {/* Row headers 1-8 */}
          <div className="flex flex-col justify-around pr-0.5 font-mono-metric text-[11px] text-text-muted">
            {Array.from({ length: SIZE }, (_, r) => (
              <span key={r}>{r + 1}</span>
            ))}
          </div>

          <div
            role="grid"
            aria-label="Othello 8 by 8 board"
            className="grid flex-1 grid-cols-8 gap-1 rounded-xl border border-[#23524c] bg-[#0f3d37] p-1.5 shadow-inner"
          >
            {board.map((rowArr, r) =>
              rowArr.map((cell, c) => {
                const key = `${r},${c}`;
                const isLegal = interactive && !disabled && legalSet.has(key);
                const isLast = lastMove?.row === r && lastMove?.col === c;
                const flips = legalFlipCounts[key] ?? 0;
                const label = `${"ABCDEFGH"[c]}${r + 1}: ${
                  cell === 1
                    ? "Black Graphite disc"
                    : cell === 2
                      ? "White Ivory disc"
                      : isLegal
                        ? `Legal move, flips ${flips}`
                        : "Empty"
                }`;

                return (
                  <button
                    key={key}
                    type="button"
                    role="gridcell"
                    aria-label={label}
                    disabled={!isLegal}
                    onClick={() => isLegal && onSelectCell?.(r, c)}
                    className={clsx(
                      "relative flex aspect-square items-center justify-center rounded-md border border-[#1d5e55] bg-[#134a43] transition-colors",
                      isLegal && "cursor-pointer hover:bg-[#196157]",
                      !isLegal && "cursor-default",
                      isLast && "ring-2 ring-accent-secondary ring-inset"
                    )}
                  >
                    {cell === 1 ? (
                      <span className="flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 border-[#6e7e99] bg-[#1b2230] shadow-md">
                        <span className="h-[42%] w-[42%] rounded-full border-2 border-[#b4c2d9]" aria-hidden="true" />
                      </span>
                    ) : cell === 2 ? (
                      <span className="flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 border-white bg-[#e8edf5] shadow-md">
                        <span className="h-[34%] w-[34%] rotate-45 rounded-[2px] bg-[#243248]" aria-hidden="true" />
                      </span>
                    ) : isLegal ? (
                      <span className="flex h-[60%] w-[60%] items-center justify-center rounded-full border border-dashed border-accent-secondary/80 bg-accent-secondary/15 font-mono-metric text-[10px] font-semibold text-accent-secondary">
                        +{flips}
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#6e7e99] bg-[#1b2230]">
            <span className="h-2 w-2 rounded-full border border-[#b4c2d9]" />
          </span>
          Black / Graphite (Ring)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#e8edf5]">
            <span className="h-1.5 w-1.5 rotate-45 bg-[#243248]" />
          </span>
          White / Ivory (Diamond)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-dashed border-accent-secondary text-[9px] text-accent-secondary">
            +
          </span>
          Legal (+flips)
        </span>
      </div>
    </div>
  );
}
