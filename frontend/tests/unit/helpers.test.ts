import { describe, expect, it } from "vitest";
import { createEmptyBoard, findWinCells, getDropRow } from "@/lib/connect-four-local";
import { formatAgentLabel, formatMs, formatPct } from "@/lib/formatters";

describe("connect-four preview helpers", () => {
  it("drops pieces with gravity and detects horizontal win", () => {
    const board = createEmptyBoard();
    for (let c = 0; c < 4; c++) {
      const r = getDropRow(board, c);
      expect(r).toBe(5);
      board[r!][c] = 1;
    }
    const win = findWinCells(board, 5, 3, 1);
    expect(win.length).toBe(4);
  });

  it("returns null for full column", () => {
    const board = createEmptyBoard();
    for (let r = 0; r < 6; r++) board[r][2] = 1;
    expect(getDropRow(board, 2)).toBeNull();
  });
});

describe("formatters", () => {
  it("formats percentages, durations, and agent names", () => {
    expect(formatPct(0.842)).toBe("84.2%");
    expect(formatMs(0.45)).toBe("0.45 ms");
    expect(formatMs(24.34)).toBe("24.3 ms");
    expect(formatAgentLabel("c4_alphabeta")).toBe("Alpha-Beta");
  });
});
