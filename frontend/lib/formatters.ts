export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return "—";
  if (ms < 1) return `${ms.toFixed(2)} ms`;
  if (ms < 100) return `${ms.toFixed(1)} ms`;
  return `${Math.round(ms)} ms`;
}

export function formatPct(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `${(val * 100).toFixed(1)}%`;
}

export function formatInt(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return Math.round(val).toLocaleString("en-US");
}

export function formatAgentLabel(id: string | null | undefined): string {
  if (!id) return "—";
  const map: Record<string, string> = {
    human: "Human",
    c4_random: "Seeded Random",
    c4_heuristic: "One-Ply Heuristic",
    c4_minimax: "Minimax",
    c4_alphabeta: "Alpha-Beta",
    c4_llm: "Optional LLM",
    gw_random: "Random Walker",
    gw_bfs: "BFS Planner",
    gw_astar: "A* Search",
    gw_qlearning: "Tabular Q-Learning",
    oth_random: "Seeded Random",
    oth_greedy: "Greedy Flips",
    oth_heuristic: "Strategic Heuristic",
    oth_alphabeta: "Alpha-Beta",
    oth_mcts: "MCTS (UCT)",
    g2048_random: "Random Slide",
    g2048_greedy: "Greedy Score",
    g2048_heuristic: "Corner Heuristic",
    g2048_expectimax: "Expectimax",
  };
  return map[id] || id;
}

export function formatGameLabel(game: string): string {
  const map: Record<string, string> = {
    connect_four: "Connect Four",
    gridworld: "GridWorld",
    othello: "Othello",
    "2048": "2048",
  };
  return map[game] || game;
}

export function formatInfoAccess(access: string): string {
  const map: Record<string, string> = {
    full_board: "Full Board",
    known_map: "Known Map (Planner)",
    interaction_only: "Interaction Only (Model-Free)",
    prompt_state: "Structured Prompt",
  };
  return map[access] || access;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
