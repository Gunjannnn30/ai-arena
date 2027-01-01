"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  Compass,
  Grid2X2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { GridWorld2D } from "@/components/games/GridWorld2D";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatAgentLabel, formatInfoAccess, formatMs } from "@/lib/formatters";
import type { GridRunResult, GridWorldMapData } from "@/lib/types";

const GridWorld3D = dynamic(() => import("@/components/graphics/GridWorld3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[400px] sm:h-[460px] items-center justify-center rounded-2xl border border-border bg-[#0b1220] text-sm text-text-muted">
      Loading isometric 3D grid…
    </div>
  ),
});

type EditTool = "inspect" | "obstacle" | "reward" | "hazard" | "start" | "goal";

export default function GridWorldPage() {
  const [presets, setPresets] = useState<GridWorldMapData[]>([]);
  const [map, setMap] = useState<GridWorldMapData | null>(null);
  const [agentId, setAgentId] = useState<"gw_random" | "gw_bfs" | "gw_astar" | "gw_qlearning">("gw_astar");
  const [hazardAware, setHazardAware] = useState(true);
  const [epsilon, setEpsilon] = useState(0);
  const [seed, setSeed] = useState(42);
  const [genSize, setGenSize] = useState<5 | 8 | 12>(8);
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const [editTool, setEditTool] = useState<EditTool>("inspect");

  const [result, setResult] = useState<GridRunResult | null>(null);
  const [comparison, setComparison] = useState<Record<string, GridRunResult> | null>(null);
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listGridMaps()
      .then((res) => {
        setPresets(res.presets);
        if (res.presets.length > 0) setMap(res.presets[0]);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load GridWorld maps."));
  }, []);

  useEffect(() => {
    if (!playing || !result) return;
    if (stepIdx >= result.path.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStepIdx((i) => i + 1), 180);
    return () => clearTimeout(t);
  }, [playing, result, stepIdx]);

  const handleRun = async (compareAll = false) => {
    if (!map) return;
    setBusy(true);
    setError(null);
    setPlaying(false);
    try {
      const resp = await api.runGridWorld({
        custom_map: {
          name: map.name,
          size: map.size,
          start: map.start,
          goal: map.goal,
          obstacles: map.obstacles,
          rewards: map.rewards,
          hazards: map.hazards,
          seed: map.seed,
        },
        agent_id: agentId,
        compare_all: compareAll,
        seed,
        epsilon,
        hazard_aware: hazardAware,
      });
      setMap(resp.map);
      setResult(resp.result);
      setComparison(resp.comparison ?? null);
      setStepIdx(0);
      setPlaying(resp.result.path.length > 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to run GridWorld agent.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const nextSeed = seed + 1;
      setSeed(nextSeed);
      const created = await api.generateGridMap({
        size: genSize,
        seed: nextSeed,
        obstacle_density: 0.2,
        num_rewards: genSize === 5 ? 1 : 2,
        num_hazards: genSize === 5 ? 1 : 3,
      });
      setMap(created);
      setResult(null);
      setComparison(null);
      setStepIdx(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate map.");
    } finally {
      setBusy(false);
    }
  };

  const toggleCoord = (list: Array<[number, number]>, r: number, c: number) => {
    const exists = list.some(([lr, lc]) => lr === r && lc === c);
    return exists ? list.filter(([lr, lc]) => !(lr === r && lc === c)) : [...list, [r, c] as [number, number]];
  };

  const handleCellClick = (r: number, c: number) => {
    if (!map) return;
    setSelectedCell([r, c]);
    if (editTool === "inspect") return;

    const isStart = map.start[0] === r && map.start[1] === c;
    const isGoal = map.goal[0] === r && map.goal[1] === c;
    const next = { ...map };

    if (editTool === "start" && !isGoal) {
      next.start = [r, c];
      next.obstacles = next.obstacles.filter(([x, y]) => !(x === r && y === c));
      next.rewards = next.rewards.filter(([x, y]) => !(x === r && y === c));
      next.hazards = next.hazards.filter(([x, y]) => !(x === r && y === c));
    } else if (editTool === "goal" && !isStart) {
      next.goal = [r, c];
      next.obstacles = next.obstacles.filter(([x, y]) => !(x === r && y === c));
      next.rewards = next.rewards.filter(([x, y]) => !(x === r && y === c));
      next.hazards = next.hazards.filter(([x, y]) => !(x === r && y === c));
    } else if (editTool === "obstacle" && !isStart && !isGoal) {
      next.obstacles = toggleCoord(next.obstacles, r, c);
      next.rewards = next.rewards.filter(([x, y]) => !(x === r && y === c));
      next.hazards = next.hazards.filter(([x, y]) => !(x === r && y === c));
    } else if (editTool === "reward" && !isStart && !isGoal) {
      next.rewards = toggleCoord(next.rewards, r, c);
      next.obstacles = next.obstacles.filter(([x, y]) => !(x === r && y === c));
      next.hazards = next.hazards.filter(([x, y]) => !(x === r && y === c));
    } else if (editTool === "hazard" && !isStart && !isGoal) {
      next.hazards = toggleCoord(next.hazards, r, c);
      next.obstacles = next.obstacles.filter(([x, y]) => !(x === r && y === c));
      next.rewards = next.rewards.filter(([x, y]) => !(x === r && y === c));
    }
    setMap(next);
    setResult(null);
  };

  const activeAgentPos =
    result && result.path[stepIdx] ? (result.path[stepIdx] as [number, number]) : map?.start ?? null;
  const visiblePath = result ? result.path.slice(0, stepIdx + 1) : [];
  const selectedKey = selectedCell ? `${selectedCell[0]},${selectedCell[1]}` : null;
  const selectedQ = selectedKey && result?.q_values ? result.q_values[selectedKey] : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {map ? <Badge tone="accent">{map.name}</Badge> : null}
          {map ? (
            <Badge tone={map.solvable ? "success" : "error"}>
              {map.solvable ? `Solvable · Optimal ${map.shortest_path_length} steps` : "Unsolvable"}
            </Badge>
          ) : null}
          {result ? (
            <Badge tone="cyan">{formatInfoAccess(result.info_access)}</Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("2d")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewMode === "2d" ? "bg-accent text-white" : "text-text-secondary"
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" /> 2D
            </button>
            <button
              type="button"
              onClick={() => setViewMode("3d")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewMode === "3d" ? "bg-accent text-white" : "text-text-secondary"
              }`}
            >
              <Box className="h-3.5 w-3.5" /> 3D Iso
            </button>
          </div>
          <Button size="sm" onClick={() => handleRun(false)} disabled={!map || busy}>
            <Play className="h-3.5 w-3.5" /> Run Agent
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleRun(true)} disabled={!map || busy}>
            <Compass className="h-3.5 w-3.5" /> Compare All
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-error/40 bg-error/10 px-4 py-2.5 text-xs text-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left: Grid + Playback + Comparison */}
        <div className="xl:col-span-8 space-y-4">
          {/* Edit toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface p-2">
            <span className="px-2 text-[11px] font-medium text-text-muted">Tool:</span>
            {(
              [
                ["inspect", "Inspect"],
                ["obstacle", "Obstacle"],
                ["reward", "Reward"],
                ["hazard", "Hazard"],
                ["start", "Start"],
                ["goal", "Goal"],
              ] as Array<[EditTool, string]>
            ).map(([tool, label]) => (
              <button
                key={tool}
                type="button"
                onClick={() => setEditTool(tool)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  editTool === tool
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {map ? (
            viewMode === "2d" ? (
              <GridWorld2D
                map={map}
                visited={result?.visited ?? []}
                path={visiblePath}
                plannedPath={result?.planned_path ?? []}
                agentPos={activeAgentPos}
                selectedCell={selectedCell}
                editMode={editTool}
                onCellClick={handleCellClick}
                qValues={result?.q_values ?? {}}
              />
            ) : (
              <GridWorld3D
                map={map}
                visited={result?.visited ?? []}
                path={visiblePath}
                agentPos={activeAgentPos}
                onCellClick={handleCellClick}
                onWebGLFallback={() => setViewMode("2d")}
              />
            )
          ) : (
            <div className="card-surface flex h-80 items-center justify-center text-sm text-text-muted">
              Loading map…
            </div>
          )}

          {/* Playback controls */}
          {result ? (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-1.5">
                <Button size="sm" onClick={() => setPlaying((p) => !p)}>
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? "Pause" : "Animate"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((i) => Math.min(result.path.length - 1, i + 1));
                  }}
                >
                  <SkipForward className="h-3.5 w-3.5" /> Step
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(0);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </Button>
              </div>
              <div className="font-mono-metric text-xs text-text-secondary">
                Step {stepIdx} / {Math.max(0, result.path.length - 1)} · Reward{" "}
                <span className={result.cumulative_reward >= 0 ? "text-success" : "text-error"}>
                  {result.cumulative_reward.toFixed(2)}
                </span>{" "}
                · Visited {result.visited_count}
              </div>
            </Card>
          ) : null}

          {/* Side-by-side comparison table */}
          {comparison ? (
            <Card className="p-4">
              <h3 className="font-display text-sm font-semibold">All-Agent Comparison on Current Map</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-text-muted">
                      <th className="py-1.5 pr-3 font-medium">Agent</th>
                      <th className="py-1.5 pr-3 font-medium">Info Access</th>
                      <th className="py-1.5 pr-3 font-medium">Solved</th>
                      <th className="py-1.5 pr-3 font-medium">Steps</th>
                      <th className="py-1.5 pr-3 font-medium">Reward</th>
                      <th className="py-1.5 pr-3 font-medium">Visited</th>
                      <th className="py-1.5 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(comparison).map((r) => (
                      <tr key={r.agent_id} className="border-b border-border/40 last:border-0">
                        <td className="py-2 pr-3 font-medium">{formatAgentLabel(r.agent_id)}</td>
                        <td className="py-2 pr-3 text-text-secondary">{formatInfoAccess(r.info_access)}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={r.success ? "success" : "error"}>{r.success ? "Yes" : "No"}</Badge>
                        </td>
                        <td className="py-2 pr-3 font-mono-metric">{r.steps}</td>
                        <td className="py-2 pr-3 font-mono-metric">{r.cumulative_reward.toFixed(2)}</td>
                        <td className="py-2 pr-3 font-mono-metric">{r.visited_count}</td>
                        <td className="py-2 font-mono-metric text-text-secondary">
                          {formatMs(r.decision_time_ms)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}
        </div>

        {/* Right: Controls & Q-value inspector */}
        <div className="xl:col-span-4 space-y-4">
          <Card className="p-4 sm:p-5 space-y-4 text-xs">
            <h3 className="font-display text-sm font-semibold">Environment & Agent</h3>

            <div>
              <label htmlFor="gw-preset" className="mb-1 block text-text-secondary">
                Preset / Split Map
              </label>
              <select
                id="gw-preset"
                value={map?.map_id ?? ""}
                onChange={(e) => {
                  const found = presets.find((p) => p.map_id === e.target.value);
                  if (found) {
                    setMap(found);
                    setResult(null);
                    setComparison(null);
                  }
                }}
                className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
              >
                {presets.map((p) => (
                  <option key={p.map_id} value={p.map_id}>
                    [{p.split.toUpperCase()}] {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="gw-size" className="mb-1 block text-text-secondary">
                  Generate Size
                </label>
                <select
                  id="gw-size"
                  value={genSize}
                  onChange={(e) => setGenSize(Number(e.target.value) as 5 | 8 | 12)}
                  className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-1.5 text-text-primary"
                >
                  <option value={5}>5×5</option>
                  <option value={8}>8×8</option>
                  <option value={12}>12×12</option>
                </select>
              </div>
              <div className="flex items-end">
                <Button variant="secondary" size="sm" className="w-full" onClick={handleGenerate} disabled={busy}>
                  <Shuffle className="h-3.5 w-3.5" /> Seeded Map
                </Button>
              </div>
            </div>

            <div>
              <label htmlFor="gw-agent" className="mb-1 block text-text-secondary">
                Agent
              </label>
              <select
                id="gw-agent"
                value={agentId}
                onChange={(e) => setAgentId(e.target.value as typeof agentId)}
                className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
              >
                <option value="gw_astar">A* Search (Known Map)</option>
                <option value="gw_bfs">BFS Planner (Known Map)</option>
                <option value="gw_qlearning">Tabular Q-Learning (Offline RL)</option>
                <option value="gw_random">Random Walker (Baseline)</option>
              </select>
            </div>

            {agentId === "gw_astar" ? (
              <label className="flex items-center gap-2 text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={hazardAware}
                  onChange={(e) => setHazardAware(e.target.checked)}
                  className="accent-[#6D5EF9]"
                />
                Hazard-aware edge costs
              </label>
            ) : null}

            {agentId === "gw_qlearning" ? (
              <div>
                <label htmlFor="gw-eps" className="mb-1 block text-text-secondary">
                  Eval Exploration ε ({epsilon.toFixed(2)})
                </label>
                <input
                  id="gw-eps"
                  type="range"
                  min={0}
                  max={0.5}
                  step={0.05}
                  value={epsilon}
                  onChange={(e) => setEpsilon(Number(e.target.value))}
                  className="w-full accent-[#30C5FF]"
                />
                <p className="mt-1 text-[11px] text-text-muted">
                  ε = 0 exploits learned Q-values greedily. Increasing ε injects random exploratory actions.
                </p>
              </div>
            ) : null}
          </Card>

          {/* Q-Value Inspector */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-secondary" />
              <h3 className="font-display text-sm font-semibold">Cell Q-Value Inspector</h3>
            </div>
            {selectedCell && selectedQ ? (
              <div className="space-y-2 text-xs">
                <div className="font-mono-metric text-text-secondary">
                  State ({selectedCell[0]}, {selectedCell[1]})
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["up", "down", "left", "right"] as const).map((dir) => (
                    <div key={dir} className="rounded-lg border border-border bg-bg-secondary px-3 py-2">
                      <div className="text-[11px] uppercase text-text-muted">{dir}</div>
                      <div className="font-mono-metric text-sm font-semibold text-accent-secondary">
                        {(selectedQ[dir] ?? 0).toFixed(3)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-text-secondary">
                Run <strong>Tabular Q-Learning</strong> and click any grid cell to inspect its learned
                state-action values Q(s, a). Planners (BFS, A*) do not maintain Q-tables because they search the
                known map directly.
              </p>
            )}
          </Card>

          {/* Explicit Info-Access Note */}
          <Card className="p-4 text-xs text-text-secondary space-y-1.5">
            <div className="font-semibold text-text-primary">Observation Difference</div>
            <p>
              <strong>BFS & A*</strong> receive full map coordinates and obstacles before moving (planning).{" "}
              <strong>Q-Learning</strong> learns only from transition rewards during offline training on the
              canonical 8×8 map — zero map peeking at test time.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
