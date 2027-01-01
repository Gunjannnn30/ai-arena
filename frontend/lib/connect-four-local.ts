/**
 * Pure local Connect Four helpers used strictly for instant landing-page preview.
 * Authoritative game rules and all AI search agents live on the FastAPI backend.
 */
export const C4_ROWS = 6;
export const C4_COLS = 7;

export function createEmptyBoard(): number[][] {
  return Array.from({ length: C4_ROWS }, () => Array(C4_COLS).fill(0));
}

export function getDropRow(board: number[][], col: number): number | null {
  if (col < 0 || col >= C4_COLS) return null;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return null;
}

export function findWinCells(
  board: number[][],
  row: number,
  col: number,
  player: number
): number[][] {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const line: number[][] = [[row, col]];
    for (const sign of [1, -1]) {
      let nr = row + sign * dr;
      let nc = col + sign * dc;
      while (nr >= 0 && nr < C4_ROWS && nc >= 0 && nc < C4_COLS && board[nr][nc] === player) {
        line.push([nr, nc]);
        nr += sign * dr;
        nc += sign * dc;
      }
    }
    if (line.length >= 4) return line;
  }
  return [];
}

/** Curated tactical mid-game preview board for the landing-page 3D showcase. */
export function createShowcaseBoard(): {
  board: number[][];
  winningCells: number[][];
  lastMove: { row: number; col: number; player: number };
} {
  const board = createEmptyBoard();
  const seq: Array<[number, number]> = [
    [3, 1], [2, 2], [3, 1], [4, 2], [4, 1], [3, 2], [5, 1], [2, 2], [2, 1], [1, 2],
  ];
  let last = { row: 5, col: 3, player: 1 };
  for (const [col, player] of seq) {
    const r = getDropRow(board, col);
    if (r !== null) {
      board[r][col] = player;
      last = { row: r, col, player };
    }
  }
  return { board, winningCells: [], lastMove: last };
}
