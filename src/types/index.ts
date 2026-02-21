export interface Session {
  id: string;
  name: string;
  genre: string;
  setting: string;
  players: Player[];
  currentScene: Scene | null;
  history: HistoryEntry[];
  councilLog: CouncilMessage[];
  currentProposal: Proposal | null;
  consensusThreshold: 'unanimous' | 'majority' | 'two-thirds';
  status: 'setup' | 'active' | 'paused' | 'complete';
}

export interface Player {
  id: string;
  name: string;
  type: 'human' | 'ai';
  model?: string;
  role: string;
  stats: {
    courage: number;
    wit: number;
    patience: number;
  };
  inventory: string[];
  personality: string;
  currentReasoning: string;
  isOnline: boolean;
}

export interface Scene {
  description: string;
  imageUrl?: string;
  timestamp: number;
}

export interface Proposal {
  id: string;
  playerId: string;
  action: string;
  votes: Record<string, 'approve' | 'reject' | 'pending' | 'modify'>;
  modifications: { playerId: string; suggestion: string }[];
  status: 'voting' | 'approved' | 'rejected';
}

export interface HistoryEntry {
  scene: string;
  proposal: string;
  votes: Record<string, string>;
  outcome: string;
  timestamp: number;
}

export interface CouncilMessage {
  id: string;
  playerId: string;
  playerName: string;
  content: string;
  timestamp: number;
}
