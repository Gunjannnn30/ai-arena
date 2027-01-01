"use client";

import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, ChevronRight, GitBranch, List, Scissors, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import type { AgentDecision, TreeNode } from "@/lib/types";
import { Badge } from "@/components/ui/primitives";
import { formatMs } from "@/lib/formatters";

function TreeNodeItem({ node, defaultExpanded = true }: { node: TreeNode; defaultExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(defaultExpanded && node.depth < 1);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className="select-none">
      <div
        className={clsx(
          "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
          node.selected
            ? "border-accent-secondary/60 bg-accent-secondary/10 text-text-primary"
            : node.pruned
              ? "border-error/30 bg-error/8 text-text-muted line-through"
              : "border-border/70 bg-surface-elevated/60 text-text-secondary"
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${node.label}`}
            className="text-text-muted hover:text-text-primary cursor-pointer"
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="inline-block w-3.5" />
        )}
        <span className="font-medium truncate">{node.label}</span>
        {node.selected && node.depth > 0 ? <Badge tone="cyan">Selected</Badge> : null}
        {node.pruned ? (
          <Badge tone="error">
            <Scissors className="h-3 w-3" /> Pruned
          </Badge>
        ) : null}
        {node.score !== null && node.score !== undefined ? (
          <span className="ml-auto font-mono-metric text-[11px] text-text-primary">
            {node.score.toFixed(2)}
          </span>
        ) : null}
      </div>

      {hasChildren && expanded ? (
        <div className="ml-4 mt-1.5 space-y-1.5 border-l border-border/70 pl-3">
          {node.children.map((child) => (
            <TreeNodeItem key={child.id} node={child} defaultExpanded={node.selected} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ExplainAgentPanel({
  decision,
  emptyHint,
}: {
  decision: AgentDecision | null;
  emptyHint?: string;
}) {
  const [tab, setTab] = useState<"summary" | "alternatives" | "tree">("summary");

  if (!decision) {
    return (
      <div className="card-surface p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <Sparkles className="h-4 w-4 text-accent-secondary" />
          Explain Agent
        </div>
        <p className="mt-2 text-xs leading-relaxed text-text-secondary">
          {emptyHint ||
            "Make a move or step an AI agent to inspect exact algorithm outputs: legal moves, scores, search depth, nodes expanded, alpha-beta cutoffs, MCTS visits, or Expectimax chance nodes. No synthetic explanations are ever invented."}
        </p>
      </div>
    );
  }

  const mctsStats = Array.isArray(decision.diagnostics?.root_action_stats)
    ? (decision.diagnostics.root_action_stats as Array<{
        label: string;
        visits: number;
        mean_value: number;
        win_estimate_pct: number;
        selected: boolean;
      }>)
    : null;

  const simsDone =
    typeof decision.diagnostics?.simulations_completed === "number"
      ? decision.diagnostics.simulations_completed
      : null;
  const chanceNodes =
    typeof decision.diagnostics?.chance_nodes === "number" ? decision.diagnostics.chance_nodes : null;
  const decisionNodes =
    typeof decision.diagnostics?.decision_nodes === "number" ? decision.diagnostics.decision_nodes : null;
  const estimatorNote =
    typeof decision.diagnostics?.estimator_note === "string" ? decision.diagnostics.estimator_note : null;

  const dirChartData =
    decision.algorithm === "expectimax" || decision.algorithm === "one_ply_heuristic"
      ? decision.evaluated_moves.map((m) => ({
          name: String(m.action).toUpperCase(),
          value: Number(m.score.toFixed(1)),
        }))
      : null;

  return (
    <div className="card-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-secondary" />
          <h3 className="font-display text-sm font-semibold text-text-primary">Explain Agent</h3>
          <Badge tone="accent">{decision.algorithm}</Badge>
        </div>
        <div className="flex flex-wrap gap-1">
          {decision.timed_out ? <Badge tone="warning">Budget Hit</Badge> : null}
          {decision.invalid_output ? <Badge tone="error">Invalid Output</Badge> : null}
          {decision.fallback_used ? <Badge tone="warning">Fallback</Badge> : null}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-border bg-bg-secondary p-0.5 text-[11px]">
        {(
          [
            ["summary", "Summary", Sparkles],
            ["alternatives", "Alternatives", List],
            ["tree", "Search Tree", GitBranch],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            disabled={id === "tree" && !decision.decision_tree}
            onClick={() => setTab(id)}
            className={clsx(
              "flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 font-medium transition-colors cursor-pointer disabled:opacity-40",
              tab === id ? "bg-surface-elevated text-text-primary" : "text-text-muted hover:text-text-primary"
            )}
          >
            <Icon className="h-3 w-3" /> {label}
          </button>
        ))}
      </div>

      {tab === "summary" ? (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-text-secondary">{decision.summary}</p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
              <div className="text-[11px] text-text-muted">Selected</div>
              <div className="mt-0.5 font-mono-metric text-sm font-semibold text-accent-secondary">
                {typeof decision.selected_action === "number"
                  ? `Col ${decision.selected_action + 1}`
                  : String(decision.selected_action).toUpperCase()}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
              <div className="text-[11px] text-text-muted">Latency</div>
              <div className="mt-0.5 font-mono-metric text-sm font-semibold">
                {formatMs(decision.decision_time_ms)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
              <div className="text-[11px] text-text-muted">
                {simsDone !== null ? "Simulations" : "Depth"}
              </div>
              <div className="mt-0.5 font-mono-metric text-sm font-semibold">
                {simsDone !== null ? simsDone : (decision.search_depth ?? "—")}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
              <div className="text-[11px] text-text-muted">
                {decisionNodes !== null ? "Decision Nodes" : "Nodes Expanded"}
              </div>
              <div className="mt-0.5 font-mono-metric text-sm font-semibold">
                {(decisionNodes ?? decision.nodes_expanded).toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
              <div className="text-[11px] text-text-muted">
                {chanceNodes !== null ? "Chance Nodes" : "Nodes Pruned"}
              </div>
              <div className="mt-0.5 font-mono-metric text-sm font-semibold text-success">
                {(chanceNodes ?? decision.nodes_pruned).toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
              <div className="text-[11px] text-text-muted">Est. Score</div>
              <div className="mt-0.5 font-mono-metric text-sm font-semibold">
                {decision.heuristic_score !== null ? decision.heuristic_score.toFixed(2) : "—"}
              </div>
            </div>
          </div>

          {/* MCTS Root Visits Chart */}
          {mctsStats && mctsStats.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-medium text-text-secondary">MCTS Root Action Visits</div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mctsStats.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                    <XAxis dataKey="label" stroke="#A7B5CA" fontSize={10} />
                    <YAxis stroke="#A7B5CA" fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151F30",
                        borderColor: "#29384E",
                        borderRadius: "8px",
                        fontSize: "11px",
                      }}
                    />
                    <Bar dataKey="visits" name="Visits" fill="#30C5FF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {estimatorNote ? <p className="text-[10px] text-text-muted">{estimatorNote}</p> : null}
            </div>
          ) : null}

          {/* 2048 Direction Value Chart */}
          {dirChartData && dirChartData.length > 0 && !mctsStats ? (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-medium text-text-secondary">Direction Value Estimates</div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dirChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#29384E" />
                    <XAxis dataKey="name" stroke="#A7B5CA" fontSize={10} />
                    <YAxis stroke="#A7B5CA" fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151F30",
                        borderColor: "#29384E",
                        borderRadius: "8px",
                        fontSize: "11px",
                      }}
                    />
                    <Bar dataKey="value" name="E[Value]" fill="#6D5EF9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}

          {decision.llm_provider ? (
            <div className="rounded-lg border border-accent/35 bg-accent/10 p-2.5 text-xs text-text-secondary">
              Provider: <strong className="text-text-primary">{decision.llm_provider}</strong> · Model:{" "}
              <strong className="text-text-primary">{decision.llm_model}</strong>
              {decision.tokens_used !== null && decision.tokens_used !== undefined
                ? ` · Tokens: ${decision.tokens_used}`
                : ""}
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "alternatives" ? (
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] text-text-muted">
                <th className="py-1.5 pr-2 font-medium">Move</th>
                <th className="py-1.5 pr-2 font-medium">Score</th>
                <th className="py-1.5 pr-2 font-medium">{simsDone !== null ? "Visits" : "Nodes"}</th>
                <th className="py-1.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {decision.evaluated_moves.map((m) => (
                <tr
                  key={String(m.action)}
                  className={clsx(
                    "border-b border-border/50 last:border-0",
                    m.selected && "bg-accent-secondary/8 font-medium text-text-primary"
                  )}
                >
                  <td className="py-1.5 pr-2 font-mono-metric">
                    {typeof m.action === "number" ? `Col ${m.action + 1}` : m.action}
                  </td>
                  <td className="py-1.5 pr-2 font-mono-metric">{m.score.toFixed(2)}</td>
                  <td className="py-1.5 pr-2 font-mono-metric">{m.nodes.toLocaleString()}</td>
                  <td className="py-1.5">
                    {m.selected ? (
                      <Badge tone="cyan">Chosen</Badge>
                    ) : m.note ? (
                      <span className="text-[11px] text-text-muted">{m.note}</span>
                    ) : (
                      <span className="text-[11px] text-text-muted">Evaluated</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "tree" && decision.decision_tree ? (
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          <TreeNodeItem node={decision.decision_tree} defaultExpanded />
          <p className="pt-1 text-[10px] text-text-muted">
            Tree preview is bounded to prevent browser slowdown.
          </p>
        </div>
      ) : null}
    </div>
  );
}
