import type {
  AgentDecision,
  AgentMetadata,
  AnalyticsPayload,
  BenchmarkRun,
  Game2048State,
  GameState,
  GridRunResult,
  GridWorldMapData,
  OthelloGameState,
  OthelloReplayFrame,
  Replay2048Frame,
  ReplayFrame,
  TrainingSummary,
} from "./types";

const PROXY_BASE = "/api/proxy";
const GAME_TOKENS = new Map<string, string>();

function storeGameToken(game: { id?: string; state_token?: string | null } | undefined): void {
  if (game?.id && game.state_token) {
    GAME_TOKENS.set(game.id, game.state_token);
  }
}

function gameTokenHeader(id: string): Record<string, string> {
  const tok = GAME_TOKENS.get(id);
  return tok ? { "X-Game-Token": tok } : {};
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const method = (options.method || "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = readCookie("ai_arena_csrf");
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }

  const res = await fetch(`${PROXY_BASE}${path}`, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) msg = String(data.detail);
      else if (data?.message) msg = String(data.message);
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => apiFetch<{ status: string; service: string }>("/health"),
  listAgents: (game?: string) =>
    apiFetch<{ agents: AgentMetadata[] }>(
      game ? `/api/v1/agents?game=${encodeURIComponent(game)}` : "/api/v1/agents"
    ),
  listGames: () => apiFetch<{ games: GameState[] }>("/api/v1/games"),
  createGame: async (payload: {
    mode: "human_vs_ai" | "ai_vs_ai" | "human_vs_human";
    player_1_type: string;
    player_2_type: string;
    player_1_depth: number;
    player_2_depth: number;
    seed: number;
  }) => {
    const g = await apiFetch<GameState>("/api/v1/games", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    storeGameToken(g);
    return g;
  },
  getGame: async (id: string) => {
    const g = await apiFetch<GameState>(`/api/v1/games/${id}`, { headers: gameTokenHeader(id) });
    storeGameToken(g);
    return g;
  },
  makeMove: async (id: string, column: number, expected_version?: number) => {
    const g = await apiFetch<GameState>(`/api/v1/games/${id}/move`, {
      method: "POST",
      headers: gameTokenHeader(id),
      body: JSON.stringify({ column, expected_version }),
    });
    storeGameToken(g);
    return g;
  },
  agentStep: async (
    id: string,
    payload: { depth?: number; time_limit_ms?: number; expected_version?: number; include_tree?: boolean } = {}
  ) => {
    const r = await apiFetch<{ game: GameState; decision: AgentDecision }>(`/api/v1/games/${id}/agent-step`, {
      method: "POST",
      headers: gameTokenHeader(id),
      body: JSON.stringify(payload),
    });
    storeGameToken(r.game);
    return r;
  },
  undoMove: async (id: string) => {
    const g = await apiFetch<GameState>(`/api/v1/games/${id}/undo`, {
      method: "POST",
      headers: gameTokenHeader(id),
    });
    storeGameToken(g);
    return g;
  },
  getReplay: (id: string) =>
    apiFetch<{
      game_id: string;
      mode: string;
      player_1_type: string;
      player_2_type: string;
      total_steps: number;
      frames: ReplayFrame[];
    }>(`/api/v1/games/${id}/replay`, { headers: gameTokenHeader(id) }),

  listGridMaps: () =>
    apiFetch<{ presets: GridWorldMapData[]; custom: GridWorldMapData[] }>("/api/v1/gridworld/maps"),
  generateGridMap: (payload: {
    size: 5 | 8 | 12;
    seed: number;
    obstacle_density: number;
    num_rewards: number;
    num_hazards: number;
    name?: string;
  }) =>
    apiFetch<GridWorldMapData>("/api/v1/gridworld/maps", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runGridWorld: (payload: {
    map_id?: string;
    custom_map?: {
      name: string;
      size: 5 | 8 | 12;
      start: [number, number];
      goal: [number, number];
      obstacles: Array<[number, number]>;
      rewards: Array<[number, number]>;
      hazards: Array<[number, number]>;
      seed?: number | null;
    };
    agent_id: "gw_random" | "gw_bfs" | "gw_astar" | "gw_qlearning";
    compare_all?: boolean;
    seed?: number;
    epsilon?: number;
    hazard_aware?: boolean;
  }) =>
    apiFetch<{
      map: GridWorldMapData;
      result: GridRunResult;
      comparison?: Record<string, GridRunResult>;
    }>("/api/v1/gridworld/run", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getTrainingSummary: () => apiFetch<TrainingSummary>("/api/v1/gridworld/training"),

  listBenchmarks: () => apiFetch<{ benchmarks: BenchmarkRun[] }>("/api/v1/benchmarks"),
  getBenchmark: (id: string) => apiFetch<BenchmarkRun>(`/api/v1/benchmarks/${id}`),
  createBenchmark: (payload: {
    name: string;
    game: "connect_four" | "gridworld" | "othello" | "2048";
    agent_a: string;
    agent_b?: string;
    matches: number;
    seed: number;
    depth_a?: number;
    depth_b?: number;
    simulations_a?: number;
    simulations_b?: number;
    time_limit_ms?: number;
    grid_size?: 5 | 8 | 12;
    grid_map_id?: string;
  }) =>
    apiFetch<BenchmarkRun>("/api/v1/benchmarks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // --- Othello ---
  createOthelloGame: async (payload: {
    mode: "human_vs_ai" | "ai_vs_ai" | "human_vs_human";
    player_1_type: string;
    player_2_type: string;
    player_1_depth: number;
    player_2_depth: number;
    simulations: number;
    seed: number;
  }) => {
    const g = await apiFetch<OthelloGameState>("/api/v1/othello/games", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    storeGameToken(g);
    return g;
  },
  othelloMove: async (id: string, row: number, col: number, expected_version?: number) => {
    const g = await apiFetch<OthelloGameState>(`/api/v1/othello/games/${id}/move`, {
      method: "POST",
      headers: gameTokenHeader(id),
      body: JSON.stringify({ row, col, expected_version }),
    });
    storeGameToken(g);
    return g;
  },
  othelloAgentStep: async (
    id: string,
    payload: { depth?: number; simulations?: number; time_limit_ms?: number; expected_version?: number; include_tree?: boolean } = {}
  ) => {
    const r = await apiFetch<{ game: OthelloGameState; decision: AgentDecision }>(
      `/api/v1/othello/games/${id}/agent-step`,
      {
        method: "POST",
        headers: gameTokenHeader(id),
        body: JSON.stringify(payload),
      }
    );
    storeGameToken(r.game);
    return r;
  },
  othelloUndo: async (id: string) => {
    const g = await apiFetch<OthelloGameState>(`/api/v1/othello/games/${id}/undo`, {
      method: "POST",
      headers: gameTokenHeader(id),
    });
    storeGameToken(g);
    return g;
  },
  othelloReplay: (id: string) =>
    apiFetch<{ game_id: string; total_steps: number; frames: OthelloReplayFrame[] }>(
      `/api/v1/othello/games/${id}/replay`,
      { headers: gameTokenHeader(id) }
    ),

  // --- 2048 ---
  create2048Game: async (payload: {
    mode: "human" | "ai";
    agent_id: string;
    depth: number;
    seed: number;
    prob_two?: number;
  }) => {
    const g = await apiFetch<Game2048State>("/api/v1/2048/games", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    storeGameToken(g);
    return g;
  },
  move2048: async (id: string, direction: "up" | "down" | "left" | "right", expected_version?: number) => {
    const g = await apiFetch<Game2048State>(`/api/v1/2048/games/${id}/move`, {
      method: "POST",
      headers: gameTokenHeader(id),
      body: JSON.stringify({ direction, expected_version }),
    });
    storeGameToken(g);
    return g;
  },
  agentStep2048: async (
    id: string,
    payload: { agent_id?: string; depth?: number; time_limit_ms?: number; expected_version?: number; include_tree?: boolean } = {}
  ) => {
    const r = await apiFetch<{ game: Game2048State; decision: AgentDecision }>(
      `/api/v1/2048/games/${id}/agent-step`,
      {
        method: "POST",
        headers: gameTokenHeader(id),
        body: JSON.stringify(payload),
      }
    );
    storeGameToken(r.game);
    return r;
  },
  undo2048: async (id: string) => {
    const g = await apiFetch<Game2048State>(`/api/v1/2048/games/${id}/undo`, {
      method: "POST",
      headers: gameTokenHeader(id),
    });
    storeGameToken(g);
    return g;
  },
  replay2048: (id: string) =>
    apiFetch<{ game_id: string; total_steps: number; frames: Replay2048Frame[] }>(
      `/api/v1/2048/games/${id}/replay`,
      { headers: gameTokenHeader(id) }
    ),
  cancelBenchmark: (id: string) =>
    apiFetch<BenchmarkRun>(`/api/v1/benchmarks/${id}/cancel`, { method: "POST" }),
  exportUrl: (id: string, format: "json" | "csv" | "md") =>
    `${PROXY_BASE}/api/v1/benchmarks/${id}/export?format=${format}`,

  getAnalytics: () => apiFetch<AnalyticsPayload>("/api/v1/analytics"),
  trackEvent: (event_type: string, payload: Record<string, unknown> = {}) =>
    apiFetch<{ recorded: boolean }>("/api/v1/analytics/events", {
      method: "POST",
      body: JSON.stringify({ event_type, payload }),
    }).catch(() => ({ recorded: false })),
};
