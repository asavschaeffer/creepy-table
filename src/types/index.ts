// ─── Core Game Types ───────────────────────────────────────────────

export interface Session {
  id: string;
  name: string;
  genre: string;
  setting: string;
  players: Player[];
  currentScene: Scene | null;
  history: HistoryEntry[];
  messages: GameMessage[];
  currentProposal: Proposal | null;
  consensusThreshold: 'unanimous' | 'majority' | 'two-thirds';
  status: 'setup' | 'active' | 'paused' | 'complete';
  memory: Memory;
  world: Record<string, unknown>;
  deliberation: DeliberationState;
  config: SessionConfig;
}

export interface SessionConfig {
  maxDeliberationRounds: number;
  autoPlay: boolean;
  speed: number; // multiplier: 0.5, 1, 2, 4
}

// ─── Player ────────────────────────────────────────────────────────

export interface Player {
  id: string;
  name: string;
  type: 'human' | 'ai';
  model?: string; // e.g. 'claude-sonnet-4-6', 'gemini-2.5-flash'
  role: string;
  inventory: string[];
  hp: number;
  maxHp: number;
  level: number;
  // Big 5 personality scores — hidden from players, updated by validation layer
  ocean: OceanScores;
  // Tracks number of actions observed for scoring confidence
  actionsObserved: number;
}

/**
 * Big Five personality model (OCEAN).
 * Scores range 0-100. Updated incrementally by the validation layer
 * based on observed player behavior. Never shown to players.
 */
export interface OceanScores {
  openness: number;        // creativity, curiosity, willingness to try new approaches
  conscientiousness: number; // planning, reliability, follow-through
  extraversion: number;     // initiative in discussion, speaking up, leading
  agreeableness: number;    // cooperation, compromise, supporting others
  neuroticism: number;      // risk aversion, hesitation, changing positions
}

// ─── Messages ──────────────────────────────────────────────────────

export type MessageType =
  | 'think'          // internal reasoning (thought bubble) — visible to audience, "private" in-fiction
  | 'speak'          // public speech (speech bubble)
  | 'propose'        // a player proposes an action
  | 'vote'           // a player votes on a proposal
  | 'dm_narration'   // DM narrates scene or outcome
  | 'dice_roll'      // dice roll result
  | 'scene_start'    // new scene begins
  | 'scene_end'      // scene concludes
  | 'system';        // system messages (player joined, etc.)

export interface GameMessage {
  id: string;
  type: MessageType;
  playerId: string | null; // null for DM/system messages
  playerName: string;
  content: string;
  metadata?: MessageMetadata;
  timestamp: number;
}

export type MessageMetadata = DiceRollData | VoteData | ProposalData | SceneTransitionData;

export interface DiceRollData {
  kind: 'dice_roll';
  dc: number;
  roll: number;       // raw d20 roll (1-20)
  total: number;      // same as roll (no modifiers)
  success: boolean;
}

export interface VoteData {
  kind: 'vote';
  proposalId: string;
  vote: 'approve' | 'reject';
  reasoning: string;
}

export interface ProposalData {
  kind: 'proposal';
  proposalId: string;
  action: string;
}

export interface SceneTransitionData {
  kind: 'scene_transition';
  fromScene: string;
  toScene: string;
  summary: string;
}

// ─── Scene ─────────────────────────────────────────────────────────

export interface Scene {
  id: string;
  description: string;
  timestamp: number;
  sceneNumber: number;
}

// ─── Proposals ─────────────────────────────────────────────────────

export interface Proposal {
  id: string;
  playerId: string;
  playerName: string;
  action: string;
  votes: Record<string, 'approve' | 'reject' | 'pending'>;
  status: 'voting' | 'approved' | 'rejected';
  detectedAt: number; // timestamp when validation layer detected the proposal
}

// ─── History ───────────────────────────────────────────────────────

export interface HistoryEntry {
  sceneId: string;
  sceneNumber: number;
  sceneDescription: string;
  proposal: string;
  votes: Record<string, 'approve' | 'reject'>;
  outcome: string;
  diceRoll?: DiceRollData;
  playerActions: { playerId: string; playerName: string; summary: string }[];
  timestamp: number;
}

// ─── Memory ────────────────────────────────────────────────────────

export interface Memory {
  /** Running transcript of current scene messages */
  short: GameMessage[];
  /** Compressed summaries of past scenes */
  long: string[];
  /** Running therapist assessment per player — evolves over time, never reset */
  playerNotes: Record<string, string>;
}

// ─── Deliberation State ────────────────────────────────────────────

export interface DeliberationState {
  phase: 'idle' | 'scene_presented' | 'deliberating' | 'proposal_active' | 'resolving' | 'narrating';
  currentRound: number;
  currentPlayerIndex: number;
  currentStep: 'waiting' | 'thinking' | 'speaking' | 'voting';
  /** Whether the loop is currently running (for auto-play) */
  running: boolean;
}

// ─── Validation Layer Output ───────────────────────────────────────

export interface ValidationResult {
  /** Did we detect a proposal in the latest message? */
  proposalDetected: boolean;
  proposalAction?: string;
  proposalPlayerId?: string;
  /** Did we detect consensus in the conversation? */
  consensusDetected: boolean;
  consensusType?: 'explicit_agreement' | 'implicit_agreement' | 'vote_result';
  /** OCEAN score adjustments for each player involved */
  oceanAdjustments: {
    playerId: string;
    adjustments: Partial<OceanScores>;
    reasoning: string;
  }[];
  /** Therapist-style behavioral note about the player */
  therapistNote?: {
    playerId: string;
    note: string;
  };
  /** Should the scene end? */
  sceneEndDetected: boolean;
  sceneEndReason?: string;
}

// ─── SSE Event Types ───────────────────────────────────────────────

export type SSEEventType =
  | 'message'           // new GameMessage added
  | 'proposal_detected' // validation layer found a proposal
  | 'consensus_reached' // consensus detected
  | 'dice_roll'         // resolution dice roll
  | 'scene_start'       // new scene beginning
  | 'scene_end'         // scene concluding
  | 'state_update'      // general session state change
  | 'ocean_update'      // Big 5 scores updated (admin only)
  | 'error';

export interface SSEEvent {
  type: SSEEventType;
  data: unknown;
  timestamp: number;
}

// ─── AI Provider Types ─────────────────────────────────────────────

export type AIProvider = 'anthropic' | 'google' | 'openrouter';

export interface AIModel {
  id: string;
  provider: AIProvider;
  label: string;
}

export const AVAILABLE_MODELS: AIModel[] = [
  { id: 'claude-sonnet-4-6', provider: 'anthropic', label: 'Claude Sonnet 4.6' },
  { id: 'gemini-2.5-flash', provider: 'google', label: 'Gemini 2.5 Flash' },
];

// ─── Player Status (real-time UI state) ────────────────────────────

export interface PlayerStatus {
  status: 'thinking' | 'speaking' | 'error' | 'idle' | 'passed';
  error?: string;
  /** Why the player passed (from their own reasoning) */
  passedReason?: string;
  timestamp: number;
}

// ─── Utility ───────────────────────────────────────────────────────

export const DEFAULT_OCEAN: OceanScores = {
  openness: 50,
  conscientiousness: 50,
  extraversion: 50,
  agreeableness: 50,
  neuroticism: 50,
};

export const DEFAULT_SESSION_CONFIG: SessionConfig = {
  maxDeliberationRounds: 3,
  autoPlay: false,
  speed: 1,
};

export const DEFAULT_DELIBERATION: DeliberationState = {
  phase: 'idle',
  currentRound: 0,
  currentPlayerIndex: 0,
  currentStep: 'waiting',
  running: false,
};


