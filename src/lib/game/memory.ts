import { Session, GameMessage, Memory, SceneRecord, Relationship, WorldFact } from '@/types';
import { compressScene, mergeEras } from '@/lib/ai/dm';

// ─── Memory Operations ─────────────────────────────────────────────

/**
 * Initialize empty memory for a new session.
 */
export function createMemory(): Memory {
  return {
    short: [],
    chronicle: { recent: [], eras: [] },
    playerNotes: {},
    relationships: {},
    worldFacts: [],
  };
}

/**
 * Add a message to short-term memory.
 */
export function addToShortTerm(memory: Memory, message: GameMessage): void {
  memory.short.push(message);
}

/**
 * Build a canonical relationship key from two player IDs (sorted).
 */
export function relationshipKey(id1: string, id2: string): string {
  return [id1, id2].sort().join('::');
}

/**
 * Get a relationship between two players, or undefined if none exists.
 */
export function getRelationship(memory: Memory, id1: string, id2: string): Relationship | undefined {
  return memory.relationships[relationshipKey(id1, id2)];
}

/**
 * Set or update a relationship between two players.
 */
export function setRelationship(
  memory: Memory,
  id1: string,
  id2: string,
  update: { summary: string; sentiment: number; lastScene: number }
): void {
  const key = relationshipKey(id1, id2);
  memory.relationships[key] = {
    summary: update.summary,
    sentiment: Math.max(-2, Math.min(2, update.sentiment)),
    lastScene: update.lastScene,
  };
}

/**
 * Upsert a world fact by key. New value replaces old.
 */
export function upsertWorldFact(memory: Memory, fact: WorldFact): void {
  const idx = memory.worldFacts.findIndex(f => f.key === fact.key);
  if (idx >= 0) {
    memory.worldFacts[idx] = fact;
  } else {
    memory.worldFacts.push(fact);
  }
}

/**
 * Flush short-term memory to long-term at scene end.
 * Compresses the full scene transcript into a SceneRecord.
 * If recent scenes exceed 5, merges the oldest 3 into an era.
 */
export async function flushToLongTerm(session: Session): Promise<string> {
  if (session.memory.short.length === 0) {
    return '';
  }

  // Compress the scene transcript
  const summary = await compressScene(session);
  const sceneNumber = session.currentScene?.sceneNumber || session.history.length + 1;

  // Push onto chronicle.recent
  const record: SceneRecord = {
    sceneNumber,
    summary,
    timestamp: Date.now(),
  };
  session.memory.chronicle.recent.push(record);

  // Era compression: if recent exceeds 5, merge oldest 3 into an era
  if (session.memory.chronicle.recent.length > 5) {
    const toMerge = session.memory.chronicle.recent.splice(0, 3);
    const eraParagraph = await mergeEras(toMerge, session);
    session.memory.chronicle.eras.push(eraParagraph);
  }

  // Clear short-term memory (playerNotes/relationships/worldFacts persist)
  session.memory.short = [];

  return `Scene ${sceneNumber}: ${summary}`;
}

/**
 * Format chronicle for DM prompts — full context.
 */
export function formatChronicleForDM(memory: Memory): string {
  const parts: string[] = [];

  if (memory.chronicle.eras.length > 0) {
    parts.push('Campaign history (broad strokes):');
    memory.chronicle.eras.forEach((era, i) => parts.push(`Era ${i + 1}: ${era}`));
  }

  if (memory.chronicle.recent.length > 0) {
    parts.push('\nRecent events:');
    memory.chronicle.recent.forEach(r => parts.push(`Scene ${r.sceneNumber}: ${r.summary}`));
  }

  return parts.join('\n');
}

/**
 * Format chronicle for player prompts — bounded window.
 */
export function formatChronicleForPlayer(memory: Memory): string {
  const parts: string[] = [];

  // Last 2 eras for broad context
  const recentEras = memory.chronicle.eras.slice(-2);
  if (recentEras.length > 0) {
    parts.push('Past events:');
    recentEras.forEach(era => parts.push(era));
  }

  // Last 3 recent scenes for tactical detail
  const recentScenes = memory.chronicle.recent.slice(-3);
  if (recentScenes.length > 0) {
    parts.push('\nRecent scenes:');
    recentScenes.forEach(r => parts.push(`Scene ${r.sceneNumber}: ${r.summary}`));
  }

  return parts.join('\n');
}

/**
 * Format world facts as a bulleted list (capped at 15).
 */
export function formatWorldFacts(memory: Memory): string {
  if (memory.worldFacts.length === 0) return '';
  const facts = memory.worldFacts.slice(-15);
  return 'World state:\n' + facts.map(f => `• ${f.description}`).join('\n');
}

/**
 * Format relationships for a specific player.
 */
export function formatRelationshipsForPlayer(
  memory: Memory,
  playerId: string,
  players: { id: string; name: string }[]
): string {
  const lines: string[] = [];
  for (const other of players) {
    if (other.id === playerId) continue;
    const rel = getRelationship(memory, playerId, other.id);
    if (!rel) continue;
    const sentimentLabel = ['hostile', 'wary', 'neutral', 'friendly', 'bonded'][rel.sentiment + 2] || 'neutral';
    lines.push(`${other.name} (${sentimentLabel}): ${rel.summary}`);
  }
  if (lines.length === 0) return '';
  return 'Your relationships:\n' + lines.join('\n');
}

/**
 * Get the context window for an AI player's prompt.
 * Includes layered chronicle + recent short-term messages.
 */
export function getPlayerContext(
  session: Session,
  playerId: string,
  maxShortTermMessages = 15
): {
  longTermContext: string;
  recentMessages: GameMessage[];
  playerHistory: GameMessage[];
} {
  // Long-term: bounded chronicle window + world facts + relationships
  const parts = [
    formatChronicleForPlayer(session.memory),
    formatWorldFacts(session.memory),
    formatRelationshipsForPlayer(session.memory, playerId, session.players),
  ].filter(Boolean);
  const longTermContext = parts.join('\n\n');

  // Short-term: recent messages (exclude the player's own thoughts from what others can "see")
  const recentMessages = session.memory.short
    .filter(m => m.type !== 'think' || m.playerId === playerId)
    .slice(-maxShortTermMessages);

  // This player's own history (thoughts + speech) for internal continuity
  const playerHistory = session.memory.short
    .filter(m => m.playerId === playerId)
    .slice(-10);

  return { longTermContext, recentMessages, playerHistory };
}

/**
 * Get a formatted string of recent speech for prompts.
 * Excludes thoughts — only what was said aloud.
 */
export function getRecentSpeech(
  session: Session,
  maxMessages = 10
): string {
  return session.memory.short
    .filter(m => m.type === 'speak' || m.type === 'dm_narration' || m.type === 'propose')
    .slice(-maxMessages)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');
}
