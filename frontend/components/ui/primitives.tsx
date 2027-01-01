"use client";

import React from "react";
import { clsx } from "clsx";

export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="32" height="32" rx="9" fill="#101827" stroke="#29384E" strokeWidth="1.5" />
      <rect x="7" y="7" width="22" height="22" rx="5" fill="#151F30" />
      <circle cx="13" cy="23" r="3.4" fill="#6D5EF9" />
      <circle cx="23" cy="23" r="3.4" fill="#F5B942" />
      <circle cx="13" cy="13" r="3.4" fill="#30C5FF" fillOpacity="0.28" stroke="#30C5FF" strokeWidth="1.2" />
      <circle cx="23" cy="13" r="3.4" fill="#6D5EF9" />
      <path d="M13 23L23 13" stroke="#30C5FF" strokeWidth="1.3" strokeDasharray="2 2" strokeLinecap="round" />
    </svg>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const styles = {
    primary:
      "bg-accent text-white hover:opacity-95 border border-transparent shadow-sm disabled:opacity-50",
    secondary:
      "bg-surface-elevated text-text-primary border border-border hover:bg-surface disabled:opacity-50",
    ghost:
      "bg-transparent text-text-secondary border border-transparent hover:bg-surface-elevated hover:text-text-primary disabled:opacity-50",
    danger:
      "bg-error/15 text-error border border-error/40 hover:bg-error/25 disabled:opacity-50",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-[10px] gap-2",
    lg: "h-12 px-6 text-sm font-medium rounded-xl gap-2",
  };
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap",
        styles[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "cyan" | "success" | "warning" | "error";
  className?: string;
}) {
  const tones = {
    neutral: "bg-surface-elevated text-text-secondary border-border",
    accent: "bg-accent/15 text-[#b4abff] border-accent/40",
    cyan: "bg-accent-secondary/12 text-accent-secondary border-accent-secondary/35",
    success: "bg-success/12 text-success border-success/35",
    warning: "bg-warning/12 text-warning border-warning/35",
    error: "bg-error/12 text-error border-error/35",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: "neutral" | "accent" | "cyan" | "success" | "warning";
}) {
  const valueColors = {
    neutral: "text-text-primary",
    accent: "text-[#a99dff]",
    cyan: "text-accent-secondary",
    success: "text-success",
    warning: "text-warning",
  };
  return (
    <div className="card-surface p-4">
      <div className="text-xs font-medium text-text-muted">{label}</div>
      <div className={clsx("mt-1.5 font-mono-metric text-2xl font-semibold tracking-tight", valueColors[tone])}>
        {value}
      </div>
      {sub ? <div className="mt-1 text-xs text-text-secondary">{sub}</div> : null}
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={clsx("card-surface", className)}>{children}</div>;
}
