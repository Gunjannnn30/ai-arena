"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

type CategoryFilter = "all" | "adversarial" | "rl" | "mcts" | "stochastic";

interface GalleryCard {
  id: string;
  title: string;
  href: string;
  category: Exclude<CategoryFilter, "all">;
  categoryLabel: string;
  tone: "accent" | "success" | "cyan" | "warning";
  description: string;
  algorithms: string[];
  modeLabel: string;
  preview: React.ReactNode;
}

const CARDS: GalleryCard[] = [
  {
    id: "connect_four",
    title: "Connect Four",
    href: "/connect-four",
    category: "adversarial",
    categoryLabel: "Adversarial Search",
    tone: "accent",
    description:
      "6×7 gravity board showcasing exact Minimax vs Alpha-Beta node pruning, decision trees, replays, and procedural 3D.",
    algorithms: ["Minimax", "Alpha-Beta", "Heuristic", "Optional LLM"],
    modeLabel: "2-Player Turn-Based · 2D / 3D",
    preview: (
      <div className="flex h-36 items-center justify-center rounded-xl border border-border bg-[#0b1220] p-4">
        <div className="grid grid-cols-7 gap-1.5 rounded-lg border border-[#243656] bg-[#162238] p-2">
          {[
            0,0,0,0,0,0,0,
            0,0,0,1,0,0,0,
            0,0,2,1,2,0,0,
            0,2,1,2,1,0,0,
          ].map((v, idx) => (
            <span
              key={idx}
              className={`h-4 w-4 rounded-full ${
                v === 1 ? "bg-[#6D5EF9] ring-1 ring-[#d8d3ff]" : v === 2 ? "bg-[#F5B942]" : "bg-[#080d18]"
              }`}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "gridworld",
    title: "GridWorld",
    href: "/gridworld",
    category: "rl",
    categoryLabel: "Pathfinding & RL",
    tone: "success",
    description:
      "Customizable 5×5, 8×8, and 12×12 grids comparing informed planners (BFS, A*) against offline-trained Tabular Q-learning.",
    algorithms: ["BFS", "A* (Manhattan)", "Q-Learning"],
    modeLabel: "Navigation Sandbox · 2D / 3D Iso",
    preview: (
      <div className="flex h-36 items-center justify-center rounded-xl border border-border bg-[#0b1220] p-4">
        <div className="grid grid-cols-5 gap-1.5">
          {[
            "s","p","p","o",".",
            ".","o","p","o",".",
            "r",".","p","p","h",
            ".","o",".","p",".",
            ".",".",".","p","g",
          ].map((t, i) => (
            <span
              key={i}
              className={`h-5 w-5 rounded-[4px] border ${
                t === "s" ? "bg-accent/50 border-accent" :
                t === "g" ? "bg-success/50 border-success" :
                t === "p" ? "bg-accent-secondary/45 border-accent-secondary" :
                t === "o" ? "bg-[#2a374f] border-[#3a4a63]" :
                t === "h" ? "bg-error/45 border-error" :
                t === "r" ? "bg-warning/45 border-warning" :
                "bg-[#131e30] border-border/60"
              }`}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "othello",
    title: "Othello / Reversi",
    href: "/othello",
    category: "mcts",
    categoryLabel: "Monte Carlo Search",
    tone: "cyan",
    description:
      "8×8 strategy board with 8-direction captures, forced passes, 3D emerald-teal felt cabinet, and UCT Monte Carlo Tree Search.",
    algorithms: ["MCTS (UCT)", "Alpha-Beta", "Strategic Heuristic", "Greedy"],
    modeLabel: "2-Player Territory · 2D / 3D",
    preview: (
      <div className="flex h-36 items-center justify-center rounded-xl border border-border bg-[#0b1220] p-4">
        <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#23524c] bg-[#114842] p-2">
          {[
            0,0,1,0,
            0,2,1,0,
            0,1,2,0,
            0,0,0,0,
          ].map((v, i) => (
            <span
              key={i}
              className={`flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#14534c]`}
            >
              {v === 1 ? <span className="h-3.5 w-3.5 rounded-full bg-[#1b2230] border border-[#9cb0ce]" /> : null}
              {v === 2 ? <span className="h-3.5 w-3.5 rounded-full bg-[#e8edf5]" /> : null}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "2048",
    title: "2048",
    href: "/2048",
    category: "stochastic",
    categoryLabel: "Stochastic Search",
    tone: "warning",
    description:
      "Seeded 4×4 merging puzzle demonstrating Expectimax with genuine probability-weighted chance nodes (90% 2 / 10% 4).",
    algorithms: ["Expectimax", "Corner Heuristic", "Greedy Score", "Random"],
    modeLabel: "Single-Player Stochastic · CSS Grid",
    preview: (
      <div className="flex h-36 items-center justify-center rounded-xl border border-border bg-[#0b1220] p-4">
        <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-border bg-[#121c2e] p-2 font-display text-[10px] font-bold">
          {[
            ["64", "bg-[#D35CA7] text-white"],
            ["32", "bg-[#A566E8] text-white"],
            ["16", "bg-[#6D5EF9] text-white"],
            ["8", "bg-[#83A7FF] text-[#0b1220]"],
            ["4", "bg-[#BFD2FF] text-[#172033]"],
            ["2", "bg-[#DCE5F5] text-[#172033]"],
            ["", "bg-[#0d1626]"],
            ["", "bg-[#0d1626]"],
          ].map(([lbl, cls], i) => (
            <span key={i} className={`flex h-9 w-9 items-center justify-center rounded-md ${cls}`}>
              {lbl}
            </span>
          ))}
        </div>
      </div>
    ),
  },
];

export default function ArenaPage() {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const visible = CARDS.filter((c) => filter === "all" || c.category === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Game Arena</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Four playable environments, each spotlighting a distinct AI decision-making paradigm. Lightweight
            previews keep navigation fast on every device.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1 text-xs">
          {(
            [
              ["all", "All (4)"],
              ["adversarial", "Minimax / α-β"],
              ["rl", "Pathfinding & RL"],
              ["mcts", "MCTS"],
              ["stochastic", "Expectimax"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`rounded-md px-2.5 py-1.5 font-medium cursor-pointer transition-colors ${
                filter === val ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {visible.map((card) => (
          <Card
            key={card.id}
            className="flex flex-col justify-between p-5 transition-colors hover:border-accent/55"
          >
            <div className="space-y-4">
              {card.preview}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone={card.tone}>{card.categoryLabel}</Badge>
                <span className="text-[11px] text-text-muted">{card.modeLabel}</span>
              </div>
              <div>
                <h3 className="font-display text-xl font-semibold text-text-primary">{card.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{card.description}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {card.algorithms.map((alg) => (
                  <Badge key={alg}>{alg}</Badge>
                ))}
              </div>
            </div>
            <div className="mt-5 pt-3 border-t border-border/70">
              <Link href={card.href}>
                <Button className="w-full sm:w-auto">
                  Launch Game <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="font-display text-base font-semibold">Run Cross-Agent Benchmarks</div>
          <p className="mt-0.5 text-xs text-text-secondary">
            All four games support seeded experiments, Wilson 95% confidence intervals, and CSV/JSON/Markdown
            report exports.
          </p>
        </div>
        <Link href="/benchmarks">
          <Button variant="secondary" size="sm">
            <FlaskConical className="h-4 w-4" /> Open Benchmark Lab
          </Button>
        </Link>
      </Card>
    </div>
  );
}
