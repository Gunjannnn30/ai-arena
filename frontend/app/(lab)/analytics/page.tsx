"use client";

import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Card, StatCard } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatAgentLabel, formatPct } from "@/lib/formatters";
import type { AnalyticsPayload, TrainingSummary } from "@/lib/types";

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [training, setTraining] = useState<TrainingSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getAnalytics(), api.getTrainingSummary()])
      .then(([a, t]) => {
        setData(a);
        setTraining(t);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const learningChart = (training?.learning_curve ?? []).map((pt) => ({
    episode: pt.episode_end,
    reward: pt.mean_reward,
    successPct: Number((pt.success_rate * 100).toFixed(1)),
    epsilon: Number((pt.epsilon * 100).toFixed(1)),
  }));

  const gwBenchChart = (data?.algorithm_performance.gridworld_benchmarks ?? []).map((b) => ({
    label: formatAgentLabel(b.agent_a.id),
    successPct: Number(((b.agent_a.success_rate ?? 0) * 100).toFixed(1)),
    meanSteps: b.agent_a.mean_steps ?? 0,
  }));

  const c4PruningChart = (data?.algorithm_performance.connect_four_benchmarks ?? [])
    .filter((b) => b.agent_a.nodes_pruned || b.agent_b.nodes_explored)
    .slice(0, 6)
    .map((b) => ({
      name: `${formatAgentLabel(b.agent_a.id)} vs ${formatAgentLabel(b.agent_b.id)}`,
      exploredA: b.agent_a.nodes_explored,
      prunedA: b.agent_a.nodes_pruned ?? 0,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Algorithm & Product Analytics
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Real algorithm measurements separated strictly from privacy-conscious session usage metrics.
        </p>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-sm text-text-muted">Loading telemetry…</Card>
      ) : (
        <>
          {/* Q-Learning Artifact Summary */}
          {training ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Training Episodes"
                value={training.episodes.toLocaleString()}
                sub={`Seed ${training.seed} · ${training.version}`}
                tone="accent"
              />
              <StatCard
                label="Convergence (≥90%)"
                value={
                  training.summary.convergence_episode_90pct
                    ? `Ep ${training.summary.convergence_episode_90pct}`
                    : "Not reached"
                }
                sub={`${training.summary.states_learned} states learned`}
                tone="cyan"
              />
              <StatCard
                label="Training Map Eval"
                value={training.summary.train_eval_success ? `${training.summary.train_eval_steps} steps` : "Fail"}
                sub={`Reward ${training.summary.train_eval_reward.toFixed(2)}`}
                tone="success"
              />
              <StatCard
                label="Held-Out Map Success"
                value={formatPct(training.summary.heldout_success_rate)}
                sub="Unseen obstacle layouts"
                tone="warning"
              />
            </div>
          ) : null}

          {/* Q-Learning Reward Curve */}
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold">
                  Tabular Q-Learning Training Curve (8×8 Canonical Map)
                </h3>
                <p className="text-xs text-text-secondary">
                  Bucketed mean episode reward & exploration rate ε. SHA-256:{" "}
                  <code className="font-mono-metric text-[11px] text-accent-secondary">
                    {training?.sha256_checksum?.slice(0, 16) ?? "n/a"}…
                  </code>
                </p>
              </div>
              <Badge tone="accent">Model-Free RL</Badge>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={learningChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                  <XAxis dataKey="episode" stroke="#A7B5CA" fontSize={12} />
                  <YAxis stroke="#A7B5CA" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#151F30",
                      borderColor: "#29384E",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line
                    type="monotone"
                    dataKey="reward"
                    name="Mean Reward"
                    stroke="#22C98B"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="successPct"
                    name="Success Rate (%)"
                    stroke="#30C5FF"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* GridWorld Success Rate Chart */}
            <Card className="p-5 space-y-3">
              <h3 className="font-display text-base font-semibold">GridWorld Benchmark Success Rate</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gwBenchChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                    <XAxis dataKey="label" stroke="#A7B5CA" fontSize={11} />
                    <YAxis stroke="#A7B5CA" fontSize={12} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151F30",
                        borderColor: "#29384E",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="successPct" name="Success (%)" fill="#22C98B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Alpha-Beta Search Efficiency */}
            <Card className="p-5 space-y-3">
              <h3 className="font-display text-base font-semibold">Connect Four Nodes Explored vs Pruned</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={c4PruningChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                    <XAxis dataKey="name" stroke="#A7B5CA" fontSize={10} />
                    <YAxis stroke="#A7B5CA" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151F30",
                        borderColor: "#29384E",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area
                      type="monotone"
                      dataKey="exploredA"
                      name="Explored"
                      stroke="#6D5EF9"
                      fill="#6D5EF9"
                      fillOpacity={0.25}
                    />
                    <Area
                      type="monotone"
                      dataKey="prunedA"
                      name="Pruned"
                      stroke="#22C98B"
                      fill="#22C98B"
                      fillOpacity={0.25}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Held-Out Evaluation Table (accessible chart companion) */}
          {training?.heldout_evaluation?.length ? (
            <Card className="p-5 overflow-x-auto">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-semibold">
                  Held-Out Evaluation Maps (Q-Learning vs Planners)
                </h3>
                <Badge tone="warning">Separate from Training Map</Badge>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-text-muted">
                    <th className="py-2 pr-3 font-medium">Held-Out Map</th>
                    <th className="py-2 pr-3 font-medium">Optimal Hops</th>
                    <th className="py-2 pr-3 font-medium">Q-Learning</th>
                    <th className="py-2 pr-3 font-medium">BFS Planner</th>
                    <th className="py-2 pr-3 font-medium">A* Search</th>
                    <th className="py-2 font-medium">Random</th>
                  </tr>
                </thead>
                <tbody className="font-mono-metric">
                  {training.heldout_evaluation.map((row) => (
                    <tr key={row.map_id} className="border-b border-border/50 last:border-0">
                      <td className="py-2 pr-3 font-sans text-text-primary">{row.map_name}</td>
                      <td className="py-2 pr-3">{row.shortest_path_length ?? "—"}</td>
                      <td className="py-2 pr-3">
                        <Badge tone={row.q_learning.success ? "success" : "error"}>
                          {row.q_learning.success ? `${row.q_learning.steps} steps` : "Fail"}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-text-secondary">
                        {row.bfs.steps} steps ({row.bfs.visited_count} vis)
                      </td>
                      <td className="py-2 pr-3 text-accent-secondary">
                        {row.astar.steps} steps ({row.astar.visited_count} vis)
                      </td>
                      <td className="py-2 text-text-muted">
                        {row.random.success ? `${row.random.steps} steps` : "Timeout"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : null}

          {/* Game-separated v2 sections: Othello & 2048 */}
          {(data?.algorithm_performance.othello_benchmarks?.length ||
            data?.algorithm_performance.game2048_benchmarks?.length) ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="p-5 space-y-3 overflow-x-auto">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold">Othello Benchmark Results</h3>
                  <Badge tone="cyan">Head-to-Head</Badge>
                </div>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-text-muted">
                      <th className="py-1.5 pr-2 font-medium">Matchup</th>
                      <th className="py-1.5 pr-2 font-medium">n</th>
                      <th className="py-1.5 pr-2 font-medium">Win A</th>
                      <th className="py-1.5 font-medium">P95 ms</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-metric">
                    {(data?.algorithm_performance.othello_benchmarks ?? []).map((b) => (
                      <tr key={b.id} className="border-b border-border/40 last:border-0">
                        <td className="py-2 pr-2 font-sans text-text-primary">
                          {formatAgentLabel(b.agent_a.id)} vs {formatAgentLabel(b.agent_b.id)}
                        </td>
                        <td className="py-2 pr-2">{b.sample_size}</td>
                        <td className="py-2 pr-2 text-accent-secondary">{formatPct(b.agent_a.win_rate)}</td>
                        <td className="py-2">{b.agent_a.p95_latency_ms}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              <Card className="p-5 space-y-3 overflow-x-auto">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold">2048 Stochastic Results</h3>
                  <Badge tone="warning">Separate Scale</Badge>
                </div>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-text-muted">
                      <th className="py-1.5 pr-2 font-medium">Agent</th>
                      <th className="py-1.5 pr-2 font-medium">n</th>
                      <th className="py-1.5 pr-2 font-medium">Mean Score</th>
                      <th className="py-1.5 font-medium">Peak Tile</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-metric">
                    {(data?.algorithm_performance.game2048_benchmarks ?? []).map((b) => (
                      <tr key={b.id} className="border-b border-border/40 last:border-0">
                        <td className="py-2 pr-2 font-sans text-text-primary">
                          {formatAgentLabel(b.agent_a.id)}
                        </td>
                        <td className="py-2 pr-2">{b.sample_size}</td>
                        <td className="py-2 pr-2 text-accent-secondary">
                          {b.agent_a.mean_score?.toLocaleString() ?? "—"}
                        </td>
                        <td className="py-2 text-warning">{b.agent_a.highest_tile_observed ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>
          ) : null}

          {/* Product Analytics (Separated!) */}
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold">Privacy-Conscious Product Telemetry</h3>
              <Badge tone="neutral">
                Synthetic seed markers: {data?.product_analytics.synthetic_seed_event_count ?? 0}
              </Badge>
            </div>
            <p className="text-xs text-text-secondary">{data?.product_analytics.note}</p>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-border bg-bg-secondary p-3">
                <div className="text-text-muted">Game Completion Rate</div>
                <div className="mt-1 font-mono-metric text-lg font-semibold">
                  {formatPct(data?.product_analytics.game_completion_rate)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-bg-secondary p-3">
                <div className="text-text-muted">Benchmark Completion Rate</div>
                <div className="mt-1 font-mono-metric text-lg font-semibold">
                  {formatPct(data?.product_analytics.benchmark_completion_rate)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-bg-secondary p-3">
                <div className="text-text-muted">Completed Games</div>
                <div className="mt-1 font-mono-metric text-lg font-semibold">
                  {data?.product_analytics.completed_games ?? 0} /{" "}
                  {data?.product_analytics.total_games_created ?? 0}
                </div>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
