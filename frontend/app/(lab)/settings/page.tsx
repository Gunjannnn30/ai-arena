"use client";

import React from "react";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { usePreferences } from "@/components/layout/AppProviders";

export default function SettingsPage() {
  const { theme, toggleTheme, graphicsMode, setGraphicsMode, reducedMotion, setReducedMotion } =
    usePreferences();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h2>
        <p className="mt-1 text-sm text-text-secondary">
          Customize rendering preferences, accessibility options, and review session data retention.
        </p>
      </div>

      <Card className="p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="text-sm font-semibold">Color Theme</div>
            <p className="text-xs text-text-secondary">
              Dark computational lab is the primary experience; light mode meets WCAG AA contrast.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            Switch to {theme === "dark" ? "Light" : "Dark"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="text-sm font-semibold">Default Rendering Mode</div>
            <p className="text-xs text-text-secondary">
              Use fast accessible 2D boards on low-power devices or enable procedural Three.js 3D studio views.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-bg-secondary p-1 text-xs">
            {(["3d", "2d"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setGraphicsMode(m)}
                className={`rounded-md px-3 py-1.5 font-medium uppercase cursor-pointer ${
                  graphicsMode === m ? "bg-accent text-white" : "text-text-secondary"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold">Reduced Motion</div>
            <p className="text-xs text-text-secondary">
              Disable piece drop bounce and winning-line pulse animations for comfort.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="h-4 w-4 accent-[#6D5EF9]"
            />
            {reducedMotion ? "Enabled" : "Off"}
          </label>
        </div>
      </Card>

      <Card className="p-5 space-y-2.5 text-xs text-text-secondary">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <ShieldCheck className="h-4 w-4 text-success" />
          Session Privacy & Data Retention
          <Badge tone="success">No PII</Badge>
        </div>
        <p>
          AI Arena assigns each browser an isolated anonymous HTTP-only session cookie so visitors never access
          each other&apos;s active games or private benchmark runs. Temporary session data expires automatically
          after 72 hours.
        </p>
        <p>
          Optional LLM inference is disabled by default in public demo deployments (`LLM_PROVIDER=disabled`),
          requiring zero paid API keys.
        </p>
      </Card>
    </div>
  );
}
