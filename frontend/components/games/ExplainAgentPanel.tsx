"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, GitBranch, List, Scissors, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import type { AgentDecision, TreeNode } from "@/lib/types";
import { Badge } from "@/components/ui/primitives";
import { formatMs } from "@/lib/formatters";

function TreeNodeItem({
  node,
  defaultExpanded = true,
}: {
  node: TreeNode;
  defaultExpanded?: boolean;
}) {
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
            {node.score.toFixed(1)}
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

export function ExplainAgentPanel({ decision }: { decision: AgentDecision | null }) {
  const [viewMode, setViewMode] = useState<"tree" | "list">("list");

  if (!decision) {
    return (
      <div className="card-surface p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <Sparkles className="h-4 w-4 text-accent-secondary" />
          Explain Agent
        </div>
        <p className="mt-2 text-xs leading-relaxed text-text-secondary">
          Make a move or step an AI agent to inspect exact algorithm outputs: legal columns, evaluated scores,
          search depth, nodes expanded, alpha-beta cutoffs, and decision latency. No synthetic explanations are
          ever invented.
        </p>
      </div>
    );
  }

  return (
    <div className="card-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-secondary" />
          <h3 className="font-display text-sm font-semibold text-text-primary">Explain Agent</h3>
          <Badge tone="accent">{decision.algorithm}</Badge>
        </div>
        {decision.timed_out ? <Badge tone="warning">Timed Out</Badge> : null}
        {decision.invalid_output ? <Badge tone="error">Invalid Output</Badge> : null}
        {decision.fallback_used ? <Badge tone="warning">Fallback Used</Badge> : null}
      </div>

      <p className="text-xs leading-relaxed text-text-secondary">{decision.summary}</p>

      {/* Core telemetry grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
          <div className="text-[11px] text-text-muted">Selected Col</div>
          <div className="mt-0.5 font-mono-metric text-sm font-semibold text-accent-secondary">
            {typeof decision.selected_action === "number"
              ? `Col ${decision.selected_action + 1}`
              : decision.selected_action}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
          <div className="text-[11px] text-text-muted">Depth</div>
          <div className="mt-0.5 font-mono-metric text-sm font-semibold">
            {decision.search_depth ?? "—"}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
          <div className="text-[11px] text-text-muted">Latency</div>
          <div className="mt-0.5 font-mono-metric text-sm font-semibold">
            {formatMs(decision.decision_time_ms)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
          <div className="text-[11px] text-text-muted">Nodes Expanded</div>
          <div className="mt-0.5 font-mono-metric text-sm font-semibold">
            {decision.nodes_expanded.toLocaleString()}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
          <div className="text-[11px] text-text-muted">Nodes Pruned</div>
          <div className="mt-0.5 font-mono-metric text-sm font-semibold text-success">
            {decision.nodes_pruned.toLocaleString()}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
          <div className="text-[11px] text-text-muted">Score</div>
          <div className="mt-0.5 font-mono-metric text-sm font-semibold">
            {decision.heuristic_score !== null ? decision.heuristic_score.toFixed(1) : "—"}
          </div>
        </div>
      </div>

      {/* LLM Metadata (only shown if LLM executed) */}
      {decision.llm_provider ? (
        <div className="rounded-lg border border-accent/35 bg-accent/10 p-2.5 text-xs text-text-secondary">
          Provider: <strong className="text-text-primary">{decision.llm_provider}</strong> · Model:{" "}
          <strong className="text-text-primary">{decision.llm_model}</strong>
          {decision.tokens_used !== null && decision.tokens_used !== undefined
            ? ` · Tokens: ${decision.tokens_used}`
            : ""}
        </div>
      ) : null}

      {/* View toggle: Accessible List vs Expandable Tree */}
      <div className="flex items-center justify-between border-t border-border pt-3">
        <span className="text-xs font-medium text-text-secondary">Evaluated Alternatives</span>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-bg-secondary p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={clsx(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer",
              viewMode === "list" ? "bg-surface-elevated text-text-primary" : "text-text-muted"
            )}
          >
            <List className="h-3 w-3" /> List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("tree")}
            disabled={!decision.decision_tree}
            className={clsx(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-40",
              viewMode === "tree" ? "bg-surface-elevated text-text-primary" : "text-text-muted"
            )}
          >
            <GitBranch className="h-3 w-3" /> Tree
          </button>
        </div>
      </div>

      {viewMode === "list" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] text-text-muted">
                <th className="py-1.5 pr-2 font-medium">Move</th>
                <th className="py-1.5 pr-2 font-medium">Score</th>
                <th className="py-1.5 pr-2 font-medium">Nodes</th>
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
                  <td className="py-1.5 pr-2 font-mono-metric">{m.score.toFixed(1)}</td>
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
      ) : decision.decision_tree ? (
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          <TreeNodeItem node={decision.decision_tree} defaultExpanded />
          <p className="pt-1 text-[10px] text-text-muted">
            Tree preview is capped at 60 nodes for clarity and performance.
          </p>
        </div>
      ) : null}
    </div>
  );
}
