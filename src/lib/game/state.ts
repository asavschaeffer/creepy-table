import { Session } from '@/types';

// Pinned to globalThis so it survives Next.js hot reloads and module re-evaluation
declare global {
  // eslint-disable-next-line no-var
  var __sessions: Map<string, Session> | undefined;
}

const sessions: Map<string, Session> =
  globalThis.__sessions ?? (globalThis.__sessions = new Map());

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function setSession(session: Session): void {
  sessions.set(session.id, session);
}

export function deleteSession(id: string): void {
  sessions.delete(id);
}

export function getAllSessions(): Session[] {
  return Array.from(sessions.values());
}
