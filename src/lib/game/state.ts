import { Session, Memory } from '@/types';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from 'fs';
import { join } from 'path';

// ─── File-based persistence ────────────────────────────────────────

const DATA_DIR = join(process.cwd(), 'data', 'sessions');

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
}

function sessionPath(id: string): string {
  return join(DATA_DIR, `${id}.json`);
}

// ─── In-memory cache (pinned to globalThis for hot reloads) ────────

declare global {
  // eslint-disable-next-line no-var
  var __sessions: Map<string, Session> | undefined;
  // eslint-disable-next-line no-var
  var __sseClients: Map<string, Set<(event: string, data: unknown) => void>> | undefined;
}

const sessions: Map<string, Session> =
  globalThis.__sessions ?? (globalThis.__sessions = new Map());

/**
 * Migrate a session's memory from the old flat format to the new tiered system.
 * Safe to call on already-migrated sessions (no-op).
 */
function migrateMemory(session: Session): void {
  const mem = session.memory as Memory & { long?: string[] };

  // Migrate long[] → chronicle
  if (mem.long && !mem.chronicle) {
    const entries = mem.long;
    const recent = entries.slice(-5).map((entry, i) => {
      // Try to extract scene number from "Scene N: ..." format
      const match = entry.match(/^Scene (\d+):\s*/);
      const sceneNumber = match ? parseInt(match[1]) : entries.length - 5 + i + 1;
      const summary = match ? entry.slice(match[0].length) : entry;
      return { sceneNumber, summary, timestamp: 0 };
    });

    // Older entries become eras, merged in chunks of 5
    const older = entries.slice(0, -5);
    const eras: string[] = [];
    for (let i = 0; i < older.length; i += 5) {
      const chunk = older.slice(i, i + 5);
      eras.push(chunk.join(' '));
    }

    mem.chronicle = { recent, eras };
    delete mem.long;
  }

  // Ensure chronicle exists
  if (!mem.chronicle) {
    mem.chronicle = { recent: [], eras: [] };
  }

  // Migrate session.world → worldFacts
  if (!mem.worldFacts) {
    mem.worldFacts = [];
    if (session.world && typeof session.world === 'object') {
      for (const [key, value] of Object.entries(session.world)) {
        if (value !== undefined && value !== null) {
          mem.worldFacts.push({
            key,
            description: String(value),
            sceneNumber: 0,
          });
        }
      }
    }
  }

  // Initialize relationships if missing
  if (!mem.relationships) {
    mem.relationships = {};
  }

  // Ensure playerNotes exists
  if (!mem.playerNotes) {
    mem.playerNotes = {};
  }
}

// Load from disk on first init
function loadFromDisk() {
  ensureDataDir();
  if (sessions.size > 0) return; // already loaded
  try {
    const files = readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
    for (const file of files) {
      try {
        const data = readFileSync(join(DATA_DIR, file), 'utf-8');
        const session: Session = JSON.parse(data);
        migrateMemory(session);
        sessions.set(session.id, session);
      } catch {
        // skip corrupt files
      }
    }
  } catch {
    // data dir doesn't exist yet
  }
}

loadFromDisk();

// ─── CRUD Operations ───────────────────────────────────────────────

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function setSession(session: Session): void {
  sessions.set(session.id, session);
  // Persist to disk async (fire and forget)
  persistSession(session);
}

export function deleteSession(id: string): void {
  sessions.delete(id);
  try {
    const path = sessionPath(id);
    if (existsSync(path)) unlinkSync(path);
  } catch {
    // ignore
  }
}

export function getAllSessions(): Session[] {
  return Array.from(sessions.values());
}

function persistSession(session: Session) {
  try {
    ensureDataDir();
    writeFileSync(sessionPath(session.id), JSON.stringify(session, null, 2));
  } catch (err) {
    console.error(`Failed to persist session ${session.id}:`, err);
  }
}

// ─── SSE Client Registry ──────────────────────────────────────────

const sseClients: Map<string, Set<(event: string, data: unknown) => void>> =
  globalThis.__sseClients ?? (globalThis.__sseClients = new Map());

export function registerSSEClient(
  sessionId: string,
  send: (event: string, data: unknown) => void
): () => void {
  if (!sseClients.has(sessionId)) {
    sseClients.set(sessionId, new Set());
  }
  sseClients.get(sessionId)!.add(send);

  // Return unsubscribe function
  return () => {
    const clients = sseClients.get(sessionId);
    if (clients) {
      clients.delete(send);
      if (clients.size === 0) sseClients.delete(sessionId);
    }
  };
}

export function broadcastSSE(sessionId: string, event: string, data: unknown): void {
  const clients = sseClients.get(sessionId);
  if (!clients) return;
  for (const send of clients) {
    try {
      send(event, data);
    } catch {
      // client disconnected
      clients.delete(send);
    }
  }
}
