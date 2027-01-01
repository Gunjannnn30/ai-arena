"use client";

import React, { useMemo } from "react";
import { clsx } from "clsx";
import { Flag, Play, ShieldAlert, Star } from "lucide-react";
import type { GridWorldMapData } from "@/lib/types";

export interface GridWorld2DProps {
  map: GridWorldMapData;
  visited?: Array<[number, number]>;
  path?: Array<[number, number]>;
  plannedPath?: Array<[number, number]>;
  agentPos?: [number, number] | null;
  selectedCell?: [number, number] | null;
  editMode?: "inspect" | "obstacle" | "reward" | "hazard" | "start" | "goal";
  onCellClick?: (row: number, col: number) => void;
  qValues?: Record<string, Record<string, number>>;
}

export function GridWorld2D({
  map,
  visited = [],
  path = [],
  plannedPath = [],
  agentPos = null,
  selectedCell = null,
  editMode = "inspect",
  onCellClick,
  qValues = {},
}: GridWorld2DProps) {
  const obsSet = useMemo(() => new Set(map.obstacles.map(([r, c]) => `${r},${c}`)), [map.obstacles]);
  const rewSet = useMemo(() => new Set(map.rewards.map(([r, c]) => `${r},${c}`)), [map.rewards]);
  const hazSet = useMemo(() => new Set(map.hazards.map(([r, c]) => `${r},${c}`)), [map.hazards]);
  const visSet = useMemo(() => new Set(visited.map(([r, c]) => `${r},${c}`)), [visited]);
  const pathSet = useMemo(() => new Set(path.map(([r, c]) => `${r},${c}`)), [path]);
  const planSet = useMemo(() => new Set(plannedPath.map(([r, c]) => `${r},${c}`)), [plannedPath]);

  const activeAgent = agentPos ?? map.start;

  return (
    <div className="rounded-2xl border border-border bg-[#0b1220] p-3 sm:p-5">
      <div
        role="grid"
        aria-label={`GridWorld ${map.size} by ${map.size}`}
        className="mx-auto grid gap-1 sm:gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${map.size}, minmax(0, 1fr))`,
          maxWidth: map.size === 12 ? "620px" : map.size === 8 ? "540px" : "440px",
        }}
      >
        {Array.from({ length: map.size }).map((_, r) =>
          Array.from({ length: map.size }).map((__, c) => {
            const key = `${r},${c}`;
            const isStart = map.start[0] === r && map.start[1] === c;
            const isGoal = map.goal[0] === r && map.goal[1] === c;
            const isObs = obsSet.has(key);
            const isRew = rewSet.has(key);
            const isHaz = hazSet.has(key);
            const isVis = visSet.has(key);
            const isPath = pathSet.has(key) || planSet.has(key);
            const isAgent = activeAgent[0] === r && activeAgent[1] === c;
            const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
            const cellQ = qValues[key];
            const bestDir = cellQ
              ? Object.entries(cellQ).reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0]
              : null;
            const arrow =
              bestDir === "up"
                ? "↑"
                : bestDir === "down"
                  ? "↓"
                  : bestDir === "left"
                    ? "←"
                    : bestDir === "right"
                      ? "→"
                      : "";

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-label={`Cell ${r},${c}${isObs ? " obstacle" : isStart ? " start" : isGoal ? " goal" : isHaz ? " hazard" : isRew ? " reward" : ""}`}
                onClick={() => onCellClick?.(r, c)}
                className={clsx(
                  "relative flex aspect-square items-center justify-center rounded-md border text-xs font-medium transition-all cursor-pointer",
                  isObs
                    ? "border-[#3a4a63] bg-[#2a374f] text-text-muted"
                    : isGoal
                      ? "border-success/70 bg-success/20 text-success"
                      : isStart
                        ? "border-accent/70 bg-accent/20 text-[#c2baff]"
                        : isHaz
                          ? "border-error/60 bg-error/15 text-error"
                          : isRew
                            ? "border-warning/60 bg-warning/15 text-warning"
                            : isPath
                              ? "border-accent-secondary/60 bg-accent-secondary/18 text-accent-secondary"
                              : isVis
                                ? "border-accent/35 bg-accent/10 text-text-secondary"
                                : "border-border/70 bg-[#121c2e] hover:bg-[#19253b] text-text-muted",
                  isSelected && "ring-2 ring-accent-secondary ring-offset-1 ring-offset-[#0b1220]",
                  editMode !== "inspect" && "hover:border-accent-secondary"
                )}
              >
                {isAgent ? (
                  <span className="h-[62%] w-[62%] rounded-full border-2 border-white bg-accent-secondary shadow-md" />
                ) : isGoal ? (
                  <Flag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : isStart ? (
                  <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                ) : isHaz ? (
                  <ShieldAlert className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : isRew ? (
                  <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : isObs ? (
                  <span className="text-[10px]" aria-hidden="true">
                    ■
                  </span>
                ) : cellQ && arrow && map.size <= 8 ? (
                  <span className="font-mono-metric text-[11px] opacity-80" aria-hidden="true">
                    {arrow}
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent-secondary border border-white" /> Agent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Play className="h-3 w-3 text-[#b4abff]" /> Start
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Flag className="h-3 w-3 text-success" /> Goal (+10)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Star className="h-3 w-3 text-warning" /> Bonus (+2)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert className="h-3 w-3 text-error" /> Hazard (−5)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2a374f] border border-[#3a4a63]" /> Obstacle
        </span>
      </div>
    </div>
  );
}
