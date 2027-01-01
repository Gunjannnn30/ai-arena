import type {
  AgentDecision,
  AgentMetadata,
  AnalyticsPayload,
  BenchmarkRun,
  GameState,
  GridRunResult,
  GridWorldMapData,
  ReplayFrame,
  TrainingSummary,
} from "./types";

const PROXY_BASE = "/api/proxy";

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
  createGame: (payload: {
    mode: "human_vs_ai" | "ai_vs_ai" | "human_vs_human";
    player_1_type: string;
    player_2_type: string;
    player_1_depth: number;
    player_2_depth: number;
    seed: number;
  }) => apiFetch<GameState>("/api/v1/games", { method: "POST", body: JSON.stringify(payload) }),
  getGame: (id: string) => apiFetch<GameState>(`/api/v1/games/${id}`),
  makeMove: (id: string, column: number, expected_version?: number) =>
    apiFetch<GameState>(`/api/v1/games/${id}/move`, {
      method: "POST",
      body: JSON.stringify({ column, expected_version }),
    }),
  agentStep: (
    id: string,
    payload: { depth?: number; time_limit_ms?: number; expected_version?: number; include_tree?: boolean } = {}
  ) =>
    apiFetch<{ game: GameState; decision: AgentDecision }>(`/api/v1/games/${id}/agent-step`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  undoMove: (id: string) => apiFetch<GameState>(`/api/v1/games/${id}/undo`, { method: "POST" }),
  getReplay: (id: string) =>
    apiFetch<{
      game_id: string;
      mode: string;
      player_1_type: string;
      player_2_type: string;
      total_steps: number;
      frames: ReplayFrame[];
    }>(`/api/v1/games/${id}/replay`),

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
    game: "connect_four" | "gridworld";
    agent_a: string;
    agent_b?: string;
    matches: number;
    seed: number;
    depth_a?: number;
    depth_b?: number;
    time_limit_ms?: number;
    grid_size?: 5 | 8 | 12;
    grid_map_id?: string;
  }) =>
    apiFetch<BenchmarkRun>("/api/v1/benchmarks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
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
