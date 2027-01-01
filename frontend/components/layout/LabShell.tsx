"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  CircleDot,
  Cpu,
  FlaskConical,
  Gamepad2,
  Grid2X2,
  Grid3X3,
  HelpCircle,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  Swords,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { Badge, BrandMark, Button } from "@/components/ui/primitives";
import { usePreferences } from "@/components/layout/AppProviders";

const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/arena", label: "Game Arena", icon: Swords },
  { href: "/connect-four", label: "Connect Four", icon: Gamepad2 },
  { href: "/gridworld", label: "GridWorld", icon: Grid3X3 },
  { href: "/othello", label: "Othello", icon: CircleDot },
  { href: "/2048", label: "2048", icon: Grid2X2 },
  { href: "/agents", label: "Agent Lab", icon: Cpu },
  { href: "/benchmarks", label: "Benchmark Lab", icon: FlaskConical },
  { href: "/history", label: "Experiment History", icon: History },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/docs", label: "Documentation", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

function getPageTitle(pathname: string): string {
  const match = NAV_ITEMS.find((item) => pathname.startsWith(item.href));
  return match ? match.label : "AI Arena";
}

export function LabShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const title = getPageTitle(pathname);

  return (
    <div className="flex min-h-screen bg-bg text-text-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-bg-secondary lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <Link href="/" className="flex items-center gap-2.5 focus:outline-none">
            <BrandMark className="h-8 w-8 shrink-0" />
            <div className="leading-tight">
              <div className="font-display text-base font-semibold tracking-tight text-text-primary">
                AI Arena
              </div>
              <div className="text-[11px] text-text-muted">Game Intelligence Lab</div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent/15 text-text-primary border border-accent/35"
                    : "text-text-secondary border border-transparent hover:bg-surface hover:text-text-primary"
                )}
              >
                <Icon className={clsx("h-4 w-4 shrink-0", active ? "text-accent-secondary" : "text-text-muted")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4 text-xs text-text-muted">
          <div className="flex items-center gap-2 text-text-secondary font-medium">
            <Activity className="h-3.5 w-3.5 text-success" />
            Local Algorithms Active
          </div>
          <p className="mt-1 leading-relaxed">
            Zero paid API keys required. Optional LLM provider disabled by default.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-border bg-bg-secondary">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
                <BrandMark className="h-7 w-7" />
                <div>
                  <div className="font-display text-sm font-semibold">AI Arena</div>
                  <div className="text-[11px] text-text-muted">Game Intelligence Lab</div>
                </div>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={clsx(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      active
                        ? "bg-accent/15 text-text-primary border border-accent/35"
                        : "text-text-secondary hover:bg-surface hover:text-text-primary"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-bg/90 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <h1 className="truncate font-display text-lg font-semibold tracking-tight md:text-xl">
              {title}
            </h1>
            <span className="hidden md:inline-flex">
              <Badge tone="success">Demo Mode · Local Compute</Badge>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setHelpOpen(true)}
              aria-label="Open lab quick help"
            >
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Help</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6">{children}</main>
      </div>

      {/* Help Modal */}
      {helpOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-dialog-title"
        >
          <div className="card-surface w-full max-w-lg p-6">
            <div className="flex items-center justify-between">
              <h2 id="help-dialog-title" className="font-display text-lg font-semibold">
                AI Arena Quick Guide
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setHelpOpen(false)} aria-label="Close help">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-text-secondary">
              <li>
                <strong className="text-text-primary">Connect Four:</strong> Play in 2D or 3D, use arrow/number keys
                (1–7) to drop discs, and inspect exact minimax/alpha-beta node counts and pruned branches.
              </li>
              <li>
                <strong className="text-text-primary">GridWorld:</strong> Compare planners (BFS, A*) with model-free
                agents (Random, offline-trained Tabular Q-learning). Edit obstacles or inspect learned Q-values per cell.
              </li>
              <li>
                <strong className="text-text-primary">Benchmark Lab:</strong> Run seeded, position-alternated batches
                with 95% Wilson confidence intervals and export CSV, JSON, or Markdown reports.
              </li>
              <li>
                <strong className="text-text-primary">Privacy & Sessions:</strong> Your games and custom benchmarks are
                scoped to an anonymous HTTP-only session cookie with automatic expiration.
              </li>
            </ul>
            <div className="mt-5 flex justify-end">
              <Button onClick={() => setHelpOpen(false)}>Got it</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
