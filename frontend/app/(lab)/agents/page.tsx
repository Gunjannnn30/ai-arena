"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, KeyRound, Lock } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatInfoAccess } from "@/lib/formatters";
import type { AgentMetadata } from "@/lib/types";

export default function AgentsPage() {
  const [agents, setAgents] = useState<AgentMetadata[]>([]);
  const [filter, setFilter] = useState<"all" | "connect_four" | "gridworld" | "othello" | "2048">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listAgents()
      .then((res) => setAgents(res.agents))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const visible = agents.filter((a) => filter === "all" || a.game === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Agent Lab</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Shared agent metadata contract exposing algorithm class, observation access, strengths, and honest
            limitations across all four games.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1 text-xs">
          {(
            [
              ["all", "All"],
              ["connect_four", "Connect Four"],
              ["gridworld", "GridWorld"],
              ["othello", "Othello"],
              ["2048", "2048"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                filter === val ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-text-muted">Loading agent registry…</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((agent) => (
            <Card key={agent.agent_id} className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-accent-secondary" />
                      <h3 className="font-display text-base font-semibold">{agent.name}</h3>
                    </div>
                    <div className="mt-1 font-mono-metric text-[11px] text-text-muted">
                      {agent.agent_id} · v{agent.version} · {agent.algorithm}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      tone={
                        agent.game === "connect_four"
                          ? "accent"
                          : agent.game === "gridworld"
                            ? "success"
                            : agent.game === "othello"
                              ? "cyan"
                              : "warning"
                      }
                    >
                      {agent.game === "connect_four"
                        ? "Connect Four"
                        : agent.game === "gridworld"
                          ? "GridWorld"
                          : agent.game === "othello"
                            ? "Othello"
                            : "2048"}
                    </Badge>
                    <Badge tone="cyan">{formatInfoAccess(agent.info_access)}</Badge>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-text-secondary">{agent.description}</p>

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-border bg-bg-secondary p-3">
                    <div className="font-medium text-success">Strengths</div>
                    <ul className="mt-1.5 space-y-1 text-text-secondary">
                      {agent.strengths.map((s) => (
                        <li key={s} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-border bg-bg-secondary p-3">
                    <div className="font-medium text-warning">Limitations</div>
                    <ul className="mt-1.5 space-y-1 text-text-secondary list-disc pl-4">
                      {agent.limitations.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                <div className="flex items-center gap-1.5 text-text-muted">
                  {agent.requires_api_key ? (
                    agent.available ? (
                      <>
                        <KeyRound className="h-3.5 w-3.5 text-success" /> Provider Configured
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5 text-warning" /> Disabled (No API Key)
                      </>
                    )
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" /> Local · Zero API Key
                    </>
                  )}
                </div>
                <Link
                  href={
                    agent.game === "connect_four"
                      ? "/connect-four"
                      : agent.game === "gridworld"
                        ? "/gridworld"
                        : agent.game === "othello"
                          ? "/othello"
                          : "/2048"
                  }
                >
                  <Button variant="ghost" size="sm">
                    Try in Arena <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
