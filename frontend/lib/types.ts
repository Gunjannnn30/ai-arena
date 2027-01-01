export type GameType = "connect_four" | "gridworld";
export type GraphicsMode = "3d" | "2d";

export interface AgentMetadata {
  agent_id: string;
  name: string;
  game: GameType;
  algorithm: string;
  version: string;
  category: "baseline" | "heuristic" | "search" | "rl" | "llm";
  info_access: "full_board" | "known_map" | "interaction_only" | "prompt_state";
  description: string;
  strengths: string[];
  limitations: string[];
  default_config: Record<string, unknown>;
  requires_api_key: boolean;
  available: boolean;
}

export interface TreeNode {
  id: string;
  depth: number;
  action: number | string | null;
  score: number | null;
  pruned: boolean;
  selected: boolean;
  player: number | null;
  label: string;
  children: TreeNode[];
}

export interface EvaluatedMove {
  action: number | string;
  score: number;
  selected: boolean;
  pruned: boolean;
  nodes: number;
  note: string;
}

export interface AgentDecision {
  agent_id: string;
  algorithm: string;
  selected_action: number | string;
  legal_actions: Array<number | string>;
  decision_time_ms: number;
  search_depth: number | null;
  nodes_expanded: number;
  nodes_pruned: number;
  heuristic_score: number | null;
  evaluated_moves: EvaluatedMove[];
  decision_tree: TreeNode | null;
  timed_out: boolean;
  invalid_output: boolean;
  fallback_used: boolean;
  summary: string;
  configuration: Record<string, unknown>;
  diagnostics: Record<string, unknown>;
  llm_provider?: string | null;
  llm_model?: string | null;
  tokens_used?: number | null;
  estimated_cost_usd?: number | null;
}

export interface GameMoveItem {
  move_number: number;
  player: number;
  actor_id: string;
  row: number;
  col: number;
  decision_time_ms: number;
  nodes_expanded: number;
  nodes_pruned: number;
  heuristic_score: number | null;
  decision: AgentDecision | { actor: string; summary: string } | null;
  created_at: string | null;
}

export interface GameState {
  id: string;
  game_type: string;
  mode: "human_vs_ai" | "ai_vs_ai" | "human_vs_human";
  player_1_type: string;
  player_2_type: string;
  player_1_depth: number;
  player_2_depth: number;
  seed: number;
  status: "in_progress" | "player_1_win" | "player_2_win" | "draw";
  current_player: 1 | 2;
  board: number[][];
  winning_cells: number[][];
  legal_moves: number[];
  move_count: number;
  version: number;
  moves: GameMoveItem[];
  state_token?: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ReplayFrame {
  step: number;
  board: number[][];
  last_move: { row: number; col: number; player: number; actor_id: string } | null;
  status: string;
  winning_cells: number[][];
  decision: AgentDecision | { actor: string; summary: string } | null;
}

export interface GridWorldMapData {
  map_id: string;
  name: string;
  size: 5 | 8 | 12;
  start: [number, number];
  goal: [number, number];
  obstacles: Array<[number, number]>;
  rewards: Array<[number, number]>;
  hazards: Array<[number, number]>;
  seed: number | null;
  split: "custom" | "train" | "eval";
  solvable: boolean;
  shortest_path_length: number | null;
  reward_config?: {
    step_penalty: number;
    wall_penalty: number;
    goal_reward: number;
    bonus_reward: number;
    hazard_penalty: number;
  };
}

export interface GridRunResult {
  agent_id: string;
  algorithm: string;
  info_access: string;
  map_id: string;
  success: boolean;
  steps: number;
  path_length: number;
  cumulative_reward: number;
  path: Array<[number, number]>;
  visited: Array<[number, number]>;
  visited_count: number;
  planned_path: Array<[number, number]>;
  decision_time_ms: number;
  timed_out: boolean;
  q_values: Record<string, Record<string, number>>;
  diagnostics: Record<string, unknown>;
}

export interface TrainingCurvePoint {
  episode_end: number;
  mean_reward: number;
  success_rate: number;
  mean_steps: number;
  epsilon: number;
}

export interface TrainingSummary {
  version: string;
  algorithm: string;
  train_map_id: string;
  seed: number;
  episodes: number;
  config: Record<string, number>;
  summary: {
    train_eval_success: boolean;
    train_eval_steps: number;
    train_eval_reward: number;
    heldout_success_rate: number;
    heldout_mean_steps: number;
    heldout_mean_reward: number;
    convergence_episode_90pct: number | null;
    states_learned: number;
  };
  learning_curve: TrainingCurvePoint[];
  heldout_evaluation: Array<{
    map_id: string;
    map_name: string;
    shortest_path_length: number | null;
    q_learning: { success: boolean; steps: number; reward: number; timed_out: boolean };
    bfs: { success: boolean; steps: number; reward: number; visited_count: number };
    astar: { success: boolean; steps: number; reward: number; visited_count: number };
    random: { success: boolean; steps: number; reward: number; timed_out: boolean };
  }>;
  sha256_checksum: string | null;
  created_at: string | null;
}

export interface BenchmarkAgentSummary {
  id: string;
  version?: string;
  depth?: number;
  info_access?: string;
  wins?: number;
  losses?: number;
  draws?: number;
  win_rate?: number;
  win_rate_ci_95?: [number, number];
  successes?: number;
  success_rate?: number;
  success_rate_ci_95?: [number, number];
  mean_steps?: number;
  mean_reward?: number;
  mean_path_length?: number;
  mean_latency_ms: number;
  median_latency_ms: number;
  p95_latency_ms: number;
  nodes_explored: number;
  nodes_pruned?: number;
  pruning_ratio?: number;
  training_episodes?: number;
}

export interface BenchmarkSummary {
  game: GameType;
  sample_size: number;
  requested_matches: number;
  cancelled: boolean;
  alternated_positions?: boolean;
  seed: number;
  agent_a: BenchmarkAgentSummary;
  agent_b?: BenchmarkAgentSummary;
  timeout_rate: number;
  invalid_move_rate?: number;
  methodology_notes?: string[];
  limitations?: string[];
}

export interface BenchmarkResultRow {
  match_index: number;
  first_player_agent: string;
  second_player_agent: string | null;
  winner_agent: string | null;
  outcome: string;
  steps: number;
  reward: number | null;
  mean_latency_a_ms: number;
  mean_latency_b_ms: number;
  nodes_a: number;
  nodes_pruned_a: number;
  nodes_b: number;
  nodes_pruned_b: number;
  timed_out: boolean;
  invalid_move: boolean;
}

export interface BenchmarkRun {
  id: string;
  name: string;
  game: GameType;
  agent_a: string;
  agent_b: string | null;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  seed: number;
  total_matches: number;
  completed_matches: number;
  progress: number;
  is_public: boolean;
  is_seed_baseline: boolean;
  config: Record<string, unknown>;
  summary: BenchmarkSummary | null;
  error_message: string | null;
  cancel_requested: boolean;
  created_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  results?: BenchmarkResultRow[];
}

export interface AnalyticsPayload {
  algorithm_performance: {
    connect_four_benchmarks: Array<{
      id: string;
      name: string;
      is_seed_baseline: boolean;
      sample_size: number;
      agent_a: BenchmarkAgentSummary;
      agent_b: BenchmarkAgentSummary;
      created_at: string | null;
    }>;
    gridworld_benchmarks: Array<{
      id: string;
      name: string;
      is_seed_baseline: boolean;
      sample_size: number;
      agent_a: BenchmarkAgentSummary;
      created_at: string | null;
    }>;
    training_curve: TrainingCurvePoint[];
    training_summary: TrainingSummary["summary"] | null;
    heldout_evaluation: TrainingSummary["heldout_evaluation"];
  };
  product_analytics: {
    note: string;
    synthetic_seed_event_count: number;
    live_event_counts: Record<string, number>;
    total_games_created: number;
    completed_games: number;
    game_completion_rate: number;
    benchmark_completion_rate: number;
    most_selected_agents: Array<{ agent_id: string; count: number }>;
  };
}
