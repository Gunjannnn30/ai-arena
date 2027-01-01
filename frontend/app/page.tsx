"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Cpu,
  ExternalLink,
  FlaskConical,
  Gamepad2,
  GitBranch,
  Grid3X3,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge, BrandMark, Button } from "@/components/ui/primitives";
import { HeroShowcase } from "@/components/graphics/HeroShowcase";
import { api } from "@/lib/api";
import { formatAgentLabel, formatMs, formatPct } from "@/lib/formatters";
import type { BenchmarkRun } from "@/lib/types";

export default function LandingPage() {
  const [highlights, setHighlights] = useState<BenchmarkRun[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .listBenchmarks()
      .then((res) => {
        setHighlights(res.benchmarks.filter((b) => b.status === "completed").slice(0, 4));
      })
      .catch(() => {
        setHighlights([]);
      })
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div className="min-h-screen bg-bg text-text-primary">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <div className="leading-tight">
              <div className="font-display text-base font-semibold tracking-tight">AI Arena</div>
              <div className="text-[11px] text-text-muted">Game Intelligence Lab</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-text-secondary md:flex">
            <a href="#agents" className="hover:text-text-primary transition-colors">
              Agents
            </a>
            <a href="#methodology" className="hover:text-text-primary transition-colors">
              Methodology
            </a>
            <a href="#highlights" className="hover:text-text-primary transition-colors">
              Benchmarks
            </a>
            <a href="#architecture" className="hover:text-text-primary transition-colors">
              Architecture
            </a>
            <Link href="/docs" className="hover:text-text-primary transition-colors">
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com/Gunjannnn30/ai-arena"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
            <Link href="/connect-four">
              <Button size="sm">
                Launch Arena <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* 1. HERO */}
      <section className="relative overflow-hidden border-b border-border lab-grid-bg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-accent/15 blur-3xl"
        />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-5 space-y-6">
            <Badge tone="cyan">
              <Sparkles className="h-3 w-3" />
              Search · Tabular RL · Reproducible Benchmarks
            </Badge>

            <h1 className="font-display text-[36px] font-bold leading-[1.08] tracking-tight sm:text-[52px] lg:text-[56px]">
              Explore how AI agents think and play.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-text-secondary">
              A game intelligence laboratory for playing, visualizing and benchmarking AI decision-making
              algorithms — from exact Minimax and Alpha-Beta pruning to offline-trained tabular Q-learning.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/connect-four">
                <Button size="lg">
                  Launch Arena <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/benchmarks">
                <Button variant="secondary" size="lg">
                  <FlaskConical className="h-4 w-4" /> View Benchmarks
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-border/80">
              <div>
                <div className="font-mono-metric text-lg font-semibold text-text-primary">2</div>
                <div className="text-[11px] text-text-muted">Game Engines</div>
              </div>
              <div>
                <div className="font-mono-metric text-lg font-semibold text-accent-secondary">9</div>
                <div className="text-[11px] text-text-muted">Agent Interfaces</div>
              </div>
              <div>
                <div className="font-mono-metric text-lg font-semibold text-success">0</div>
                <div className="text-[11px] text-text-muted">API Keys Needed</div>
              </div>
            </div>
          </div>

          {/* 2. INTERACTIVE 3D GAME PREVIEW */}
          <div className="lg:col-span-7">
            <HeroShowcase />
          </div>
        </div>
      </section>

      {/* 3. SUPPORTED AGENTS */}
      <section id="agents" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <Badge tone="accent">Supported Agents</Badge>
          <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Compare search, heuristics, planners, and reinforcement learning honestly
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            Every agent declares its information access (known map vs. interaction-only vs. full board) so
            comparisons never hide unfair compute or observation advantages.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Alpha-Beta & Minimax",
              tag: "Connect Four · Search",
              tone: "cyan" as const,
              desc: "Identical center-first move ordering and static evaluation allow exact node-count and branch-pruning comparisons.",
            },
            {
              title: "One-Ply Heuristic",
              tag: "Connect Four · Baseline",
              tone: "accent" as const,
              desc: "Scores immediate wins, forced threat blocks, center-column preference, and open 4-cell potential windows.",
            },
            {
              title: "BFS & A* Search",
              tag: "GridWorld · Planners",
              tone: "success" as const,
              desc: "Full-map pathfinders contrasting uninformed breadth expansion with Manhattan hazard-aware A* search.",
            },
            {
              title: "Tabular Q-Learning",
              tag: "GridWorld · Model-Free RL",
              tone: "warning" as const,
              desc: "Trained offline with seeded epsilon-greedy updates, bundled with SHA-256 checksum, evaluated on held-out maps.",
            },
          ].map((card) => (
            <div key={card.title} className="card-surface p-5 flex flex-col justify-between">
              <div>
                <Badge tone={card.tone}>{card.tag}</Badge>
                <h3 className="mt-3 font-display text-base font-semibold">{card.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">{card.desc}</p>
              </div>
              <Link
                href="/agents"
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-accent-secondary hover:underline"
              >
                Inspect in Agent Lab <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* 4. HOW BENCHMARKING WORKS */}
      <section id="methodology" className="border-y border-border bg-bg-secondary/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <Badge tone="cyan">Methodology</Badge>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Reproducible experiments, not cherry-picked runs
            </h2>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              {
                step: "01",
                title: "Seeded Determinism",
                desc: "Every match and generated GridWorld map records its exact PRNG seed and algorithm version.",
              },
              {
                step: "02",
                title: "Alternated First Player",
                desc: "Connect Four pairs swap player 1 and player 2 each game to cancel first-mover advantage.",
              },
              {
                step: "03",
                title: "Bounded Jobs & CI",
                desc: "Background runner enforces timeouts, cancellation, and reports 95% Wilson score confidence intervals.",
              },
              {
                step: "04",
                title: "Auditable Exports",
                desc: "Download raw match rows as CSV, structured JSON payloads, or ready-to-share Markdown reports.",
              },
            ].map((item) => (
              <div key={item.step} className="card-surface p-5">
                <div className="font-mono-metric text-xs font-semibold text-accent-secondary">{item.step}</div>
                <h3 className="mt-2 font-display text-base font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. REAL BENCHMARK HIGHLIGHTS */}
      <section id="highlights" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="success">Live Measured Results</Badge>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Real benchmark highlights
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary">
              Fetched directly from the FastAPI database — never hardcoded.
            </p>
          </div>
          <Link href="/benchmarks">
            <Button variant="secondary" size="sm">
              Open Benchmark Lab <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {!loaded ? (
            <div className="card-surface p-6 text-sm text-text-muted md:col-span-2">
              Loading live benchmark results from backend…
            </div>
          ) : highlights.length === 0 ? (
            <div className="card-surface flex flex-col items-start justify-between gap-4 p-6 md:col-span-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-base font-semibold">No completed benchmarks yet</h3>
                <p className="mt-1 text-xs text-text-secondary">
                  Run your first reproducible Connect Four or GridWorld experiment in the Benchmark Lab.
                </p>
              </div>
              <Link href="/benchmarks">
                <Button size="sm">Run First Benchmark</Button>
              </Link>
            </div>
          ) : (
            highlights.map((run) => {
              const a = run.summary?.agent_a;
              const b = run.summary?.agent_b;
              return (
                <div key={run.id} className="card-surface p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-sm font-semibold text-text-primary">{run.name}</div>
                      <div className="mt-0.5 text-[11px] text-text-muted font-mono-metric">
                        {run.game === "connect_four" ? "Connect Four" : "GridWorld"} · n=
                        {run.summary?.sample_size ?? run.completed_matches} · seed={run.seed}
                      </div>
                    </div>
                    <Badge tone={run.is_seed_baseline ? "neutral" : "success"}>
                      {run.is_seed_baseline ? "Baseline" : "Completed"}
                    </Badge>
                  </div>

                  {run.game === "connect_four" && a && b ? (
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg border border-border bg-bg-secondary p-3">
                        <div className="text-text-muted">{formatAgentLabel(a.id)}</div>
                        <div className="mt-1 font-mono-metric text-lg font-semibold text-accent-secondary">
                          {formatPct(a.win_rate)}
                        </div>
                        <div className="text-[11px] text-text-muted">
                          {formatMs(a.mean_latency_ms)} avg · {(a.nodes_pruned ?? 0).toLocaleString()} pruned
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-bg-secondary p-3">
                        <div className="text-text-muted">{formatAgentLabel(b.id)}</div>
                        <div className="mt-1 font-mono-metric text-lg font-semibold text-text-primary">
                          {formatPct(b.win_rate)}
                        </div>
                        <div className="text-[11px] text-text-muted">
                          {formatMs(b.mean_latency_ms)} avg · {(b.nodes_explored ?? 0).toLocaleString()} nodes
                        </div>
                      </div>
                    </div>
                  ) : a ? (
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
                        <div className="text-[11px] text-text-muted">Success</div>
                        <div className="mt-0.5 font-mono-metric text-base font-semibold text-success">
                          {formatPct(a.success_rate)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
                        <div className="text-[11px] text-text-muted">Mean Steps</div>
                        <div className="mt-0.5 font-mono-metric text-base font-semibold">
                          {a.mean_steps?.toFixed(1) ?? "—"}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-bg-secondary p-2.5">
                        <div className="text-[11px] text-text-muted">Mean Reward</div>
                        <div className="mt-0.5 font-mono-metric text-base font-semibold text-accent-secondary">
                          {a.mean_reward?.toFixed(2) ?? "—"}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 6. ARCHITECTURE OVERVIEW & CAPABILITIES */}
      <section id="architecture" className="border-y border-border bg-bg-secondary/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <Badge tone="accent">System Architecture</Badge>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Decoupled game engines, authoritative API, optional 3D layer
            </h2>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "Next.js 15 + React Three Fiber",
                desc: "Same-origin API proxy, lazy-loaded procedural PBR Connect Four & Isometric GridWorld scenes, fast accessible 2D fallback, Recharts telemetry.",
              },
              {
                icon: Cpu,
                title: "FastAPI Authoritative Engine",
                desc: "Graphics-independent Connect Four & Gymnasium-style GridWorld rules, deterministic seeded agents, bounded background benchmark runner, CSRF & session isolation.",
              },
              {
                icon: ShieldCheck,
                title: "PostgreSQL / SQLite + Alembic",
                desc: "10 normalized tables with replay frames, experiment configs, Q-learning training artifacts with SHA-256 checksums, and privacy-conscious product events.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="card-surface p-5">
                  <Icon className="h-5 w-5 text-accent-secondary" />
                  <h3 className="mt-3 font-display text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-text-secondary">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Product Capabilities Quick Links */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { href: "/connect-four", icon: Gamepad2, label: "Connect Four Studio" },
              { href: "/gridworld", icon: Grid3X3, label: "GridWorld & Q-Values" },
              { href: "/analytics", icon: BarChart3, label: "Analytics & Learning Curves" },
              { href: "/docs", icon: GitBranch, label: "PRD, ADRs & Algorithm Docs" },
            ].map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="card-elevated flex items-center justify-between px-4 py-3 text-sm font-medium text-text-primary hover:border-accent/60 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-accent-secondary" />
                    {link.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. FOOTER */}
      <footer className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-6 w-6" />
            <div className="text-xs text-text-secondary">
              <strong className="text-text-primary">AI Arena</strong> — Built by{" "}
              <a
                href="https://github.com/Gunjannnn30"
                target="_blank"
                rel="noreferrer"
                className="text-accent-secondary hover:underline"
              >
                Gunjan Jain
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
            <Link href="/overview" className="hover:text-text-primary">
              Overview
            </Link>
            <Link href="/benchmarks" className="hover:text-text-primary">
              Benchmarks
            </Link>
            <Link href="/docs" className="hover:text-text-primary">
              Documentation
            </Link>
            <a
              href="https://github.com/Gunjannnn30/ai-arena"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-text-primary"
            >
              GitHub Repository <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
