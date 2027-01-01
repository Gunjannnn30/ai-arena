"use client";

import React, { useRef } from "react";
import { clsx } from "clsx";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";

const TILE_STYLES: Record<number, string> = {
  0: "bg-[#0d1626] border border-border/50 text-transparent",
  2: "bg-[#DCE5F5] text-[#172033] border border-[#c7d4ea]",
  4: "bg-[#BFD2FF] text-[#172033] border border-[#a5beff]",
  8: "bg-[#83A7FF] text-[#0b1220] border border-[#6f97ff]",
  16: "bg-[#6D5EF9] text-white border border-[#8578ff]",
  32: "bg-[#A566E8] text-white border border-[#b982f2]",
  64: "bg-[#D35CA7] text-white border border-[#e079ba]",
  128: "bg-gradient-to-br from-[#30C5FF] to-[#5546D9] text-white border border-[#5bd3ff]",
  256: "bg-gradient-to-br from-[#22C98B] to-[#0284C7] text-white border border-[#49daa3]",
  512: "bg-gradient-to-br from-[#F5B942] to-[#D97706] text-[#0b1220] border border-[#ffd06b]",
  1024: "bg-gradient-to-br from-[#F05D72] to-[#9333EA] text-white border border-[#f58494]",
  2048: "bg-gradient-to-br from-[#F5B942] via-[#EC4899] to-[#6D5EF9] text-white border border-[#ffe08a] shadow-lg",
};

function tileClass(val: number): string {
  return (
    TILE_STYLES[val] ??
    "bg-gradient-to-br from-[#0ea5e9] to-[#6D5EF9] text-white border border-[#7dd3fc] shadow-lg"
  );
}

export function Game2048Board({
  board,
  legalMoves = ["up", "down", "left", "right"],
  disabled = false,
  onMove,
}: {
  board: number[][];
  legalMoves?: Array<"up" | "down" | "left" | "right">;
  disabled?: boolean;
  onMove?: (dir: "up" | "down" | "left" | "right") => void;
}) {
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current || disabled || !onMove) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      const dir = dx > 0 ? "right" : "left";
      if (legalMoves.includes(dir)) onMove(dir);
    } else {
      const dir = dy > 0 ? "down" : "up";
      if (legalMoves.includes(dir)) onMove(dir);
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="grid"
        aria-label="2048 game board, 4 by 4"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="mx-auto grid aspect-square w-full max-w-[440px] grid-cols-4 gap-2.5 rounded-2xl border border-border bg-[#121c2e] p-3 shadow-inner touch-none sm:gap-3 sm:p-4"
      >
        {board.map((rowArr, r) =>
          rowArr.map((val, c) => (
            <div
              key={`${r}-${c}`}
              role="gridcell"
              aria-label={`Row ${r + 1} Col ${c + 1}: ${val === 0 ? "Empty" : val}`}
              className={clsx(
                "flex items-center justify-center rounded-xl font-display font-bold transition-all duration-150 select-none",
                tileClass(val),
                val >= 1024 ? "text-xl sm:text-2xl" : val >= 128 ? "text-2xl sm:text-3xl" : "text-2xl sm:text-4xl"
              )}
            >
              {val > 0 ? val : ""}
            </div>
          ))
        )}
      </div>

      {/* Accessible Directional Controls */}
      <div className="mx-auto flex w-fit flex-col items-center gap-1.5" aria-label="Directional move buttons">
        <button
          type="button"
          disabled={disabled || !legalMoves.includes("up")}
          onClick={() => onMove?.("up")}
          aria-label="Slide Up"
          className="flex h-10 w-12 items-center justify-center rounded-lg border border-border bg-surface text-text-primary hover:bg-surface-elevated disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-1.5">
          {(
            [
              ["left", ArrowLeft, "Slide Left"],
              ["down", ArrowDown, "Slide Down"],
              ["right", ArrowRight, "Slide Right"],
            ] as const
          ).map(([dir, Icon, label]) => (
            <button
              key={dir}
              type="button"
              disabled={disabled || !legalMoves.includes(dir)}
              onClick={() => onMove?.(dir)}
              aria-label={label}
              className="flex h-10 w-12 items-center justify-center rounded-lg border border-border bg-surface text-text-primary hover:bg-surface-elevated disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
        <p className="mt-0.5 text-[11px] text-text-muted">Use arrow keys, WASD, touch swipe, or buttons</p>
      </div>
    </div>
  );
}
