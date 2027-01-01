"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatAgentLabel, formatDateShort, formatPct } from "@/lib/formatters";
import type { BenchmarkRun } from "@/lib/types";

export default function HistoryPage() {
  const [runs, setRuns] = useState<BenchmarkRun[]>([]);
  const [gameFilter, setGameFilter] = useState<"all" | "connect_four" | "gridworld">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listBenchmarks()
      .then((res) => setRuns(res.benchmarks))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = runs.filter((r) => gameFilter === "all" || r.game === gameFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Experiment History
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            All public baseline experiments and runs scoped to your current anonymous session.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1 text-xs">
          {(
            [
              ["all", "All"],
              ["connect_four", "Connect Four"],
              ["gridworld", "GridWorld"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setGameFilter(val)}
              className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                gameFilter === val ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Card className="p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-text-muted">
              <th className="py-2 pr-3 font-medium">Name</th>
              <th className="py-2 pr-3 font-medium">Game</th>
              <th className="py-2 pr-3 font-medium">Matchup</th>
              <th className="py-2 pr-3 font-medium">Seed</th>
              <th className="py-2 pr-3 font-medium">Result</th>
              <th className="py-2 pr-3 font-medium">Created</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 font-medium">Export</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((run) => (
              <tr key={run.id} className="border-b border-border/50 last:border-0">
                <td className="py-2.5 pr-3 font-medium text-text-primary">
                  {run.name}
                  {run.is_seed_baseline ? (
                    <Badge tone="neutral" className="ml-2">
                      Baseline
                    </Badge>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 text-text-secondary">
                  {run.game === "connect_four" ? "Connect Four" : "GridWorld"}
                </td>
                <td className="py-2.5 pr-3 text-text-secondary">
                  {formatAgentLabel(run.agent_a)}
                  {run.agent_b ? ` vs ${formatAgentLabel(run.agent_b)}` : ""}
                </td>
                <td className="py-2.5 pr-3 font-mono-metric">{run.seed}</td>
                <td className="py-2.5 pr-3 font-mono-metric text-accent-secondary">
                  {run.game === "connect_four"
                    ? formatPct(run.summary?.agent_a?.win_rate)
                    : formatPct(run.summary?.agent_a?.success_rate)}
                </td>
                <td className="py-2.5 pr-3 text-text-muted whitespace-nowrap">
                  {formatDateShort(run.created_at)}
                </td>
                <td className="py-2.5 pr-3">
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
                <td className="py-2.5">
                  {run.status === "completed" ? (
                    <div className="flex items-center gap-1">
                      <a href={api.exportUrl(run.id, "csv")} download aria-label={`Export ${run.name} CSV`}>
                        <Button variant="ghost" size="sm">
                          <Download className="h-3 w-3" /> CSV
                        </Button>
                      </a>
                      <a href={api.exportUrl(run.id, "md")} download aria-label={`Export ${run.name} Markdown`}>
                        <Button variant="ghost" size="sm">
                          MD
                        </Button>
                      </a>
                    </div>
                  ) : (
                    <span className="text-text-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-text-muted">
                  No experiments found for this filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
