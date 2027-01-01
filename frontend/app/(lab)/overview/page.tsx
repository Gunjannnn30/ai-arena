"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Cpu, FlaskConical, Gamepad2, Grid3X3 } from "lucide-react";
import { Badge, Button, Card, StatCard } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatAgentLabel, formatMs, formatPct } from "@/lib/formatters";
import type { AnalyticsPayload, BenchmarkRun } from "@/lib/types";

export default function OverviewPage() {
  const [benchmarks, setBenchmarks] = useState<BenchmarkRun[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.listBenchmarks(), api.getAnalytics()])
      .then(([b, a]) => {
        setBenchmarks(b.benchmarks);
        setAnalytics(a);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const completed = benchmarks.filter((b) => b.status === "completed");
  const abVsMm = completed.find(
    (b) => b.game === "connect_four" && b.agent_a === "c4_alphabeta" && b.agent_b === "c4_minimax"
  );
  const qSummary = analytics?.algorithm_performance.training_summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-accent-secondary">
            Research Workspace
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Game Intelligence Overview
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Live snapshot of playable environments, offline Q-learning artifact, and benchmark experiments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/connect-four">
            <Button size="sm">
              <Gamepad2 className="h-4 w-4" /> Play Connect Four
            </Button>
          </Link>
          <Link href="/benchmarks">
            <Button variant="secondary" size="sm">
              <FlaskConical className="h-4 w-4" /> Run Benchmark
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Completed Benchmarks"
          value={loading ? "…" : completed.length}
          sub="Reproducible seeded runs"
          tone="cyan"
        />
        <StatCard
          label="Alpha-Beta Pruning Ratio"
          value={
            abVsMm?.summary?.agent_a?.pruning_ratio !== undefined
              ? formatPct(abVsMm.summary.agent_a.pruning_ratio)
              : "—"
          }
          sub="vs Minimax at equal depth"
          tone="accent"
        />
        <StatCard
          label="Q-Learning Held-Out Eval"
          value={qSummary ? formatPct(qSummary.heldout_success_rate) : "—"}
          sub={qSummary ? `Train map: ${qSummary.train_eval_steps} steps` : "Offline trained"}
          tone="success"
        />
        <StatCard
          label="Games Recorded"
          value={loading ? "…" : (analytics?.product_analytics.total_games_created ?? 0)}
          sub="Session-isolated matches"
          tone="neutral"
        />
      </div>

      {/* Environment Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <Badge tone="accent">Game 01</Badge>
              <Gamepad2 className="h-5 w-5 text-accent-secondary" />
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold">Connect Four Studio</h3>
            <p className="mt-2 text-sm text-text-secondary">
              Play Human vs AI, AI vs AI, or local pass-and-play in procedural 3D or accessible 2D. Inspect
              live minimax scores, branch cutoffs, and step through full move replays.
            </p>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <Link href="/connect-four">
              <Button size="sm">
                Open Studio <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Link href="/agents">
              <Button variant="ghost" size="sm">
                <Cpu className="h-3.5 w-3.5" /> Agents
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <Badge tone="success">Game 02</Badge>
              <Grid3X3 className="h-5 w-5 text-success" />
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold">GridWorld Navigation Lab</h3>
            <p className="mt-2 text-sm text-text-secondary">
              Customize 5×5, 8×8, or 12×12 environments. Contrast informed planners (BFS, A*) against
              interaction-only agents (Random, Tabular Q-learning) and inspect per-cell Q-values.
            </p>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <Link href="/gridworld">
              <Button size="sm">
                Open GridWorld <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Link href="/analytics">
              <Button variant="ghost" size="sm">
                <BarChart3 className="h-3.5 w-3.5" /> Learning Curve
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* Recent Benchmarks Table */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold">Recent Benchmark Runs</h3>
          <Link href="/history" className="text-xs font-medium text-accent-secondary hover:underline">
            View full history →
          </Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th className="py-2 pr-3 font-medium">Experiment</th>
                <th className="py-2 pr-3 font-medium">Game</th>
                <th className="py-2 pr-3 font-medium">Agents</th>
                <th className="py-2 pr-3 font-medium">Sample</th>
                <th className="py-2 pr-3 font-medium">Primary Metric</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {benchmarks.slice(0, 6).map((run) => (
                <tr key={run.id} className="border-b border-border/50 last:border-0">
                  <td className="py-2.5 pr-3 font-medium text-text-primary">{run.name}</td>
                  <td className="py-2.5 pr-3 text-text-secondary">
                    {run.game === "connect_four" ? "Connect Four" : "GridWorld"}
                  </td>
                  <td className="py-2.5 pr-3 text-text-secondary">
                    {formatAgentLabel(run.agent_a)}
                    {run.agent_b ? ` vs ${formatAgentLabel(run.agent_b)}` : ""}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-metric">
                    {run.completed_matches}/{run.total_matches}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-metric text-accent-secondary">
                    {run.game === "connect_four"
                      ? `${formatPct(run.summary?.agent_a?.win_rate)} (${formatMs(run.summary?.agent_a?.mean_latency_ms)})`
                      : formatPct(run.summary?.agent_a?.success_rate)}
                  </td>
                  <td className="py-2.5">
                    <Badge
                      tone={
                        run.status === "completed"
                          ? "success"
                          : run.status === "failed"
                            ? "error"
                            : "warning"
                      }
                    >
                      {run.status}
                    </Badge>
                  </td>
                </tr>
              ))}
              {!loading && benchmarks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-text-muted">
                    No benchmarks recorded yet. Visit Benchmark Lab to launch your first run.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
