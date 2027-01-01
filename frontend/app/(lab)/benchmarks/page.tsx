"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, FlaskConical, Play, StopCircle } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatAgentLabel, formatGameLabel, formatMs, formatPct } from "@/lib/formatters";
import type { BenchmarkRun, GameType } from "@/lib/types";

export default function BenchmarksPage() {
  const [runs, setRuns] = useState<BenchmarkRun[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<BenchmarkRun | null>(null);

  const [game, setGame] = useState<GameType>("othello");
  const [name, setName] = useState("Othello MCTS vs Greedy");
  const [agentA, setAgentA] = useState("oth_mcts");
  const [agentB, setAgentB] = useState("oth_greedy");
  const [matches, setMatches] = useState(6);
  const [seed, setSeed] = useState(42);
  const [depthA, setDepthA] = useState(2);
  const [depthB, setDepthB] = useState(2);
  const [simsA, setSimsA] = useState(60);
  const [simsB, setSimsB] = useState(60);
  const [gridSize, setGridSize] = useState<5 | 8 | 12>(8);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    try {
      const res = await api.listBenchmarks();
      setRuns(res.benchmarks);
      if (!selectedId && res.benchmarks.length > 0) {
        const preferred =
          res.benchmarks.find((b) => (b.game === "connect_four" || b.game === "othello") && b.status === "completed") ??
          res.benchmarks[0];
        setSelectedId(preferred.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load benchmarks.");
    }
  }, [selectedId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const detailStatusRef = React.useRef<BenchmarkRun["status"] | null>(null);
  useEffect(() => {
    detailStatusRef.current = detail?.status ?? null;
  }, [detail?.status]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const fetchOne = async () => {
      try {
        const data = await api.getBenchmark(selectedId);
        if (!active) return;
        setDetail(data);
        setRuns((prev) => prev.map((r) => (r.id === data.id ? { ...r, ...data } : r)));
      } catch {
        // ignore transient poll error
      }
    };
    fetchOne();
    const interval = setInterval(() => {
      if (detailStatusRef.current === "queued" || detailStatusRef.current === "running") {
        fetchOne();
      }
    }, 900);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [selectedId]);

  const handleGameChange = (next: GameType) => {
    setGame(next);
    if (next === "connect_four") {
      setAgentA("c4_alphabeta");
      setAgentB("c4_heuristic");
      setName("Alpha-Beta vs Heuristic");
      setMatches(20);
      setDepthA(3);
      setDepthB(3);
    } else if (next === "othello") {
      setAgentA("oth_mcts");
      setAgentB("oth_greedy");
      setName("Othello MCTS vs Greedy");
      setMatches(6);
      setDepthA(2);
      setDepthB(2);
    } else if (next === "2048") {
      setAgentA("g2048_heuristic");
      setName("2048 Corner Heuristic Eval");
      setMatches(8);
      setDepthA(2);
    } else {
      setAgentA("gw_qlearning");
      setName("Q-Learning Held-Out Eval");
      setMatches(20);
    }
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createBenchmark({
        name: name.trim() || "Benchmark Experiment",
        game,
        agent_a: agentA,
        agent_b: game === "connect_four" || game === "othello" ? agentB : undefined,
        matches,
        seed,
        depth_a: depthA,
        depth_b: depthB,
        simulations_a: simsA,
        simulations_b: simsB,
        time_limit_ms: game === "2048" ? 400 : 1500,
        grid_size: gridSize,
      });
      setRuns((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setDetail(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start benchmark.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    try {
      const updated = await api.cancelBenchmark(detail.id);
      setDetail((prev) => (prev ? { ...prev, ...updated } : updated));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancel failed.");
    }
  };

  const headToHeadData =
    (detail?.summary?.game === "connect_four" || detail?.summary?.game === "othello") &&
    detail.summary.agent_a &&
    detail.summary.agent_b
      ? [
          {
            metric: "Win Rate (%)",
            [formatAgentLabel(detail.summary.agent_a.id)]: Number(
              ((detail.summary.agent_a.win_rate ?? 0) * 100).toFixed(1)
            ),
            [formatAgentLabel(detail.summary.agent_b.id)]: Number(
              ((detail.summary.agent_b.win_rate ?? 0) * 100).toFixed(1)
            ),
          },
          {
            metric: "Mean Latency (ms)",
            [formatAgentLabel(detail.summary.agent_a.id)]: detail.summary.agent_a.mean_latency_ms,
            [formatAgentLabel(detail.summary.agent_b.id)]: detail.summary.agent_b.mean_latency_ms,
          },
          {
            metric: "P95 Latency (ms)",
            [formatAgentLabel(detail.summary.agent_a.id)]: detail.summary.agent_a.p95_latency_ms,
            [formatAgentLabel(detail.summary.agent_b.id)]: detail.summary.agent_b.p95_latency_ms,
          },
        ]
      : [];

  const tileDistData =
    detail?.summary?.game === "2048" && detail.summary.agent_a.max_tile_distribution
      ? Object.entries(detail.summary.agent_a.max_tile_distribution).map(([tile, count]) => ({
          tile,
          count,
        }))
      : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Benchmark Experiment Lab
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Reproducible experiments across all four games with alternating positions, paired seeds, 95% Wilson
          confidence intervals, and downloadable CSV / JSON / Markdown reports.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-error/40 bg-error/10 px-4 py-2.5 text-xs text-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-12">
        <Card className="p-5 xl:col-span-4 space-y-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-accent-secondary" />
            <h3 className="font-display text-base font-semibold">Configure Experiment</h3>
          </div>

          <form onSubmit={handleLaunch} className="space-y-3 text-xs">
            <div>
              <label htmlFor="bm-name" className="mb-1 block text-text-secondary">Experiment Name</label>
              <input id="bm-name" value={name} onChange={(e) => setName(e.target.value)} required className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary" />
            </div>

            <div>
              <label htmlFor="bm-game" className="mb-1 block text-text-secondary">Game Environment</label>
              <select
                id="bm-game"
                value={game}
                onChange={(e) => handleGameChange(e.target.value as GameType)}
                className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
              >
                <option value="connect_four">Connect Four (Head-to-Head)</option>
                <option value="othello">Othello / Reversi (Head-to-Head)</option>
                <option value="2048">2048 (Stochastic Episodes)</option>
                <option value="gridworld">GridWorld (Episode Suite)</option>
              </select>
            </div>

            {game === "connect_four" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bm-agent-a" className="mb-1 block text-text-secondary">Agent A</label>
                  <select id="bm-agent-a" value={agentA} onChange={(e) => setAgentA(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value="c4_alphabeta">Alpha-Beta</option>
                    <option value="c4_minimax">Minimax</option>
                    <option value="c4_heuristic">Heuristic</option>
                    <option value="c4_random">Random</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bm-agent-b" className="mb-1 block text-text-secondary">Agent B</label>
                  <select id="bm-agent-b" value={agentB} onChange={(e) => setAgentB(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value="c4_heuristic">Heuristic</option>
                    <option value="c4_random">Random</option>
                    <option value="c4_minimax">Minimax</option>
                    <option value="c4_alphabeta">Alpha-Beta</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bm-da" className="mb-1 block text-text-secondary">Depth A ({depthA})</label>
                  <input id="bm-da" type="range" min={1} max={4} value={depthA} onChange={(e) => setDepthA(Number(e.target.value))} className="w-full accent-[#6D5EF9]" />
                </div>
                <div>
                  <label htmlFor="bm-db" className="mb-1 block text-text-secondary">Depth B ({depthB})</label>
                  <input id="bm-db" type="range" min={1} max={4} value={depthB} onChange={(e) => setDepthB(Number(e.target.value))} className="w-full accent-[#30C5FF]" />
                </div>
              </div>
            ) : null}

            {game === "othello" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bm-oth-a" className="mb-1 block text-text-secondary">Agent A</label>
                  <select id="bm-oth-a" value={agentA} onChange={(e) => setAgentA(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value="oth_mcts">MCTS (UCT)</option>
                    <option value="oth_alphabeta">Alpha-Beta</option>
                    <option value="oth_heuristic">Strategic Heuristic</option>
                    <option value="oth_greedy">Greedy Flips</option>
                    <option value="oth_random">Random</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bm-oth-b" className="mb-1 block text-text-secondary">Agent B</label>
                  <select id="bm-oth-b" value={agentB} onChange={(e) => setAgentB(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value="oth_greedy">Greedy Flips</option>
                    <option value="oth_random">Random</option>
                    <option value="oth_heuristic">Strategic Heuristic</option>
                    <option value="oth_alphabeta">Alpha-Beta</option>
                    <option value="oth_mcts">MCTS (UCT)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bm-sa" className="mb-1 block text-text-secondary">MCTS Sims A ({simsA})</label>
                  <input id="bm-sa" type="range" min={20} max={200} step={20} value={simsA} onChange={(e) => setSimsA(Number(e.target.value))} className="w-full accent-[#6D5EF9]" />
                </div>
                <div>
                  <label htmlFor="bm-sb" className="mb-1 block text-text-secondary">MCTS Sims B ({simsB})</label>
                  <input id="bm-sb" type="range" min={20} max={200} step={20} value={simsB} onChange={(e) => setSimsB(Number(e.target.value))} className="w-full accent-[#30C5FF]" />
                </div>
              </div>
            ) : null}

            {game === "2048" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bm-2048-a" className="mb-1 block text-text-secondary">Agent</label>
                  <select id="bm-2048-a" value={agentA} onChange={(e) => setAgentA(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value="g2048_expectimax">Expectimax</option>
                    <option value="g2048_heuristic">Corner Heuristic</option>
                    <option value="g2048_greedy">Greedy Score</option>
                    <option value="g2048_random">Random Slide</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bm-2048-d" className="mb-1 block text-text-secondary">Depth ({depthA})</label>
                  <input id="bm-2048-d" type="range" min={1} max={2} value={depthA} onChange={(e) => setDepthA(Number(e.target.value))} className="w-full accent-[#6D5EF9]" />
                </div>
              </div>
            ) : null}

            {game === "gridworld" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bm-gw-a" className="mb-1 block text-text-secondary">Agent</label>
                  <select id="bm-gw-a" value={agentA} onChange={(e) => setAgentA(e.target.value)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value="gw_astar">A* Search</option>
                    <option value="gw_bfs">BFS Planner</option>
                    <option value="gw_qlearning">Tabular Q-Learning</option>
                    <option value="gw_random">Random Walker</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bm-gw-s" className="mb-1 block text-text-secondary">Map Size</label>
                  <select id="bm-gw-s" value={gridSize} onChange={(e) => setGridSize(Number(e.target.value) as 5 | 8 | 12)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-2 text-text-primary">
                    <option value={5}>5×5</option>
                    <option value={8}>8×8</option>
                    <option value={12}>12×12</option>
                  </select>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="bm-matches" className="mb-1 block text-text-secondary">Matches / Episodes</label>
                <input id="bm-matches" type="number" min={2} max={game === "othello" || game === "2048" ? 24 : 500} value={matches} onChange={(e) => setMatches(Math.max(2, Number(e.target.value) || 2))} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-1.5 font-mono-metric text-text-primary" />
              </div>
              <div>
                <label htmlFor="bm-seed" className="mb-1 block text-text-secondary">Seed</label>
                <input id="bm-seed" type="number" min={0} max={999999} value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} className="w-full rounded-lg border border-border bg-bg-secondary px-2.5 py-1.5 font-mono-metric text-text-primary" />
              </div>
            </div>

            {game === "othello" || game === "2048" ? (
              <p className="text-[10px] text-text-muted">
                Serverless deployments cap inline Othello & 2048 runs at 24 matches/episodes to stay within
                function time limits.
              </p>
            ) : null}

            <Button type="submit" className="w-full" disabled={submitting}>
              <Play className="h-4 w-4" /> {submitting ? "Running…" : "Run Benchmark"}
            </Button>
          </form>

          <div className="border-t border-border pt-3">
            <div className="mb-2 text-xs font-medium text-text-secondary">Available Runs ({runs.length})</div>
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {runs.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    selectedId === r.id
                      ? "border-accent bg-accent/12 text-text-primary"
                      : "border-border/70 bg-bg-secondary text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{r.name}</span>
                    <Badge tone={r.status === "completed" ? "success" : r.status === "failed" ? "error" : "warning"}>
                      {r.status}
                    </Badge>
                  </div>
                  <div className="mt-0.5 font-mono-metric text-[10px] text-text-muted">
                    {formatGameLabel(r.game)} · {r.completed_matches}/{r.total_matches} · seed {r.seed}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </Card>

        <div className="xl:col-span-8 space-y-4">
          {!detail ? (
            <Card className="p-8 text-center text-sm text-text-muted">
              Select a benchmark run or launch a new experiment to inspect results.
            </Card>
          ) : (
            <>
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-semibold">{detail.name}</h3>
                      <Badge tone={detail.status === "completed" ? "success" : detail.status === "failed" ? "error" : "warning"}>
                        {detail.status}
                      </Badge>
                      <Badge tone="cyan">{formatGameLabel(detail.game)}</Badge>
                    </div>
                    <p className="mt-1 font-mono-metric text-[11px] text-text-muted">
                      ID: {detail.id} · Seed: {detail.seed} · n={detail.completed_matches}/{detail.total_matches}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.status === "running" || detail.status === "queued" ? (
                      <Button variant="danger" size="sm" onClick={handleCancel}>
                        <StopCircle className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    ) : null}
                    {detail.status === "completed" ? (
                      <>
                        <a href={api.exportUrl(detail.id, "csv")} download>
                          <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> CSV</Button>
                        </a>
                        <a href={api.exportUrl(detail.id, "json")} download>
                          <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> JSON</Button>
                        </a>
                        <a href={api.exportUrl(detail.id, "md")} download>
                          <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> Markdown</Button>
                        </a>
                      </>
                    ) : null}
                  </div>
                </div>

                {/* Head-to-head table (Connect Four & Othello) */}
                {(detail.summary?.game === "connect_four" || detail.summary?.game === "othello") &&
                detail.summary.agent_b ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-text-muted">
                          <th className="py-2 pr-3 font-medium">Metric</th>
                          <th className="py-2 pr-3 font-medium">Agent A ({formatAgentLabel(detail.summary.agent_a.id)})</th>
                          <th className="py-2 font-medium">Agent B ({formatAgentLabel(detail.summary.agent_b.id)})</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-metric">
                        <tr className="border-b border-border/50">
                          <td className="py-2 pr-3 font-sans text-text-secondary">Wins / Losses / Draws</td>
                          <td className="py-2 pr-3">{detail.summary.agent_a.wins} / {detail.summary.agent_a.losses} / {detail.summary.agent_a.draws}</td>
                          <td className="py-2">{detail.summary.agent_b.wins} / {detail.summary.agent_b.losses} / {detail.summary.agent_b.draws}</td>
                        </tr>
                        <tr className="border-b border-border/50">
                          <td className="py-2 pr-3 font-sans text-text-secondary">Win Rate (95% Wilson CI)</td>
                          <td className="py-2 pr-3 text-accent-secondary">
                            {formatPct(detail.summary.agent_a.win_rate)} [{formatPct(detail.summary.agent_a.win_rate_ci_95?.[0])}–{formatPct(detail.summary.agent_a.win_rate_ci_95?.[1])}]
                          </td>
                          <td className="py-2">
                            {formatPct(detail.summary.agent_b.win_rate)} [{formatPct(detail.summary.agent_b.win_rate_ci_95?.[0])}–{formatPct(detail.summary.agent_b.win_rate_ci_95?.[1])}]
                          </td>
                        </tr>
                        <tr className="border-b border-border/50">
                          <td className="py-2 pr-3 font-sans text-text-secondary">Mean / Median / P95</td>
                          <td className="py-2 pr-3">{formatMs(detail.summary.agent_a.mean_latency_ms)} / {formatMs(detail.summary.agent_a.median_latency_ms)} / {formatMs(detail.summary.agent_a.p95_latency_ms)}</td>
                          <td className="py-2">{formatMs(detail.summary.agent_b.mean_latency_ms)} / {formatMs(detail.summary.agent_b.median_latency_ms)} / {formatMs(detail.summary.agent_b.p95_latency_ms)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 font-sans text-text-secondary">Nodes Explored</td>
                          <td className="py-2 pr-3">{detail.summary.agent_a.nodes_explored.toLocaleString()}</td>
                          <td className="py-2">{detail.summary.agent_b.nodes_explored.toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : detail.summary?.game === "2048" ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">Mean Score</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold text-accent-secondary">
                        {detail.summary.agent_a.mean_score?.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">Highest Tile</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold text-warning">
                        {detail.summary.agent_a.highest_tile_observed}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">2048 Rate</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold text-success">
                        {formatPct(detail.summary.agent_a.rate_2048)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">Chance Nodes</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold">
                        {(detail.summary.agent_a.chance_nodes ?? 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ) : detail.summary?.game === "gridworld" ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">Success Rate</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold text-success">{formatPct(detail.summary.agent_a.success_rate)}</div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">Mean Steps</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold">{detail.summary.agent_a.mean_steps?.toFixed(1)}</div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">Mean Reward</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold text-accent-secondary">{detail.summary.agent_a.mean_reward?.toFixed(2)}</div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-3">
                      <div className="text-text-muted">P95 Latency</div>
                      <div className="mt-1 font-mono-metric text-lg font-semibold">{formatMs(detail.summary.agent_a.p95_latency_ms)}</div>
                    </div>
                  </div>
                ) : null}

                {detail.summary?.methodology_notes?.length ? (
                  <div className="rounded-lg border border-border bg-bg-secondary p-3 text-xs text-text-secondary">
                    <div className="font-medium text-text-primary mb-1">Methodology</div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {detail.summary.methodology_notes.map((n) => <li key={n}>{n}</li>)}
                    </ul>
                  </div>
                ) : null}
              </Card>

              {headToHeadData.length > 0 && detail.summary?.agent_b ? (
                <Card className="p-5">
                  <h4 className="font-display text-sm font-semibold mb-4">Visual Comparison</h4>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={headToHeadData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                        <XAxis dataKey="metric" stroke="#A7B5CA" fontSize={12} />
                        <YAxis stroke="#A7B5CA" fontSize={12} />
                        <Tooltip contentStyle={{ backgroundColor: "#151F30", borderColor: "#29384E", borderRadius: "8px", fontSize: "12px" }} />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar dataKey={formatAgentLabel(detail.summary.agent_a.id)} fill="#6D5EF9" radius={[6, 6, 0, 0]} />
                        <Bar dataKey={formatAgentLabel(detail.summary.agent_b.id)} fill="#30C5FF" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ) : null}

              {tileDistData.length > 0 ? (
                <Card className="p-5">
                  <h4 className="font-display text-sm font-semibold mb-4">2048 Highest Tile Distribution</h4>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={tileDistData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                        <XAxis dataKey="tile" stroke="#A7B5CA" fontSize={12} />
                        <YAxis stroke="#A7B5CA" fontSize={12} allowDecimals={false} />
                        <Tooltip contentStyle={{ backgroundColor: "#151F30", borderColor: "#29384E", borderRadius: "8px", fontSize: "12px" }} />
                        <Bar dataKey="count" name="Episodes" fill="#F5B942" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
