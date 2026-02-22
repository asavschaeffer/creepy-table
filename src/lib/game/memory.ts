import { Session, GameMessage, Memory } from '@/types';
import { compressScene } from '@/lib/ai/dm';

// ─── Memory Operations ─────────────────────────────────────────────

/**
 * Initialize empty memory for a new session.
 */
export function createMemory(): Memory {
  return {
    short: [],
    long: [],
    playerNotes: {},
  };
}

/**
 * Add a message to short-term memory.
 */
export function addToShortTerm(memory: Memory, message: GameMessage): void {
  memory.short.push(message);
}

/**
 * Flush short-term memory to long-term at scene end.
 * Compresses the full scene transcript into a summary via the DM.
 */
export async function flushToLongTerm(session: Session): Promise<string> {
  if (session.memory.short.length === 0) {
    return '';
  }

  // Compress the scene transcript
  const summary = await compressScene(session);

  // Append to long-term memory
  const sceneNumber = session.currentScene?.sceneNumber || session.history.length + 1;
  const entry = `Scene ${sceneNumber}: ${summary}`;
  session.memory.long.push(entry);

  // Compress player notes — roll scene notes into one sentence, keep last ~5
  if (!session.memory.playerNotes) session.memory.playerNotes = {};
  for (const playerId of Object.keys(session.memory.playerNotes)) {
    const notes = session.memory.playerNotes[playerId];
    if (notes.length > 5) {
      // Merge the oldest notes into one compressed entry, keep recent ones
      const toCompress = notes.slice(0, notes.length - 4);
      const toKeep = notes.slice(notes.length - 4);
      const compressed = toCompress.join(' ').slice(0, 200);
      session.memory.playerNotes[playerId] = [compressed, ...toKeep];
    }
  }

  // Clear short-term memory
  session.memory.short = [];

  return entry;
}

/**
 * Get the context window for an AI player's prompt.
 * Includes long-term memory + recent short-term messages.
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
  // Long-term: all scene summaries
  const longTermContext = session.memory.long.length > 0
    ? session.memory.long.join('\n')
    : '';

  // Short-term: recent messages (exclude the player's own thoughts from what others can "see")
  const recentMessages = session.memory.short
    .filter(m => m.type !== 'think' || m.playerId === playerId) // only see own thoughts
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
