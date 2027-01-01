"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { GraphicsMode } from "@/lib/types";

interface PreferencesContextValue {
  theme: "dark" | "light";
  toggleTheme: () => void;
  graphicsMode: GraphicsMode;
  setGraphicsMode: (mode: GraphicsMode) => void;
  reducedMotion: boolean;
  setReducedMotion: (val: boolean) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [graphicsMode, setGraphicsModeState] = useState<GraphicsMode>("3d");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("ai-arena-theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
      const savedGfx = localStorage.getItem("ai-arena-graphics");
      if (savedGfx === "2d" || savedGfx === "3d") {
        setGraphicsModeState(savedGfx);
      }
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReduced) setReducedMotion(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("ai-arena-theme", next);
    } catch {
      // ignore
    }
  };

  const setGraphicsMode = (mode: GraphicsMode) => {
    setGraphicsModeState(mode);
    try {
      localStorage.setItem("ai-arena-graphics", mode);
    } catch {
      // ignore
    }
  };

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        toggleTheme,
        graphicsMode,
        setGraphicsMode,
        reducedMotion,
        setReducedMotion,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within AppProviders");
  }
  return ctx;
}
