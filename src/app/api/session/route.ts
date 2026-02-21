import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import {
  Session,
  DEFAULT_OCEAN,
  DEFAULT_SESSION_CONFIG,
  DEFAULT_DELIBERATION,
} from '@/types';
import { getSession, setSession, getAllSessions, deleteSession } from '@/lib/game/state';
import { createMemory } from '@/lib/game/memory';

// GET /api/session — list all sessions
// GET /api/session?id=xxx — get a single session
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (id) {
    const session = getSession(id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }
    return NextResponse.json(session);
  }

  // Return lightweight session list (omit messages/memory for performance)
  const sessions = getAllSessions().map(s => ({
    id: s.id,
    name: s.name,
    genre: s.genre,
    status: s.status,
    playerCount: s.players.length,
    sceneCount: s.history.length,
    players: s.players.map(p => ({ id: p.id, name: p.name, type: p.type, role: p.role })),
  }));
  return NextResponse.json(sessions);
}

// POST /api/session — create a new session
export async function POST(request: Request) {
  const body = await request.json();

  const session: Session = {
    id: uuidv4(),
    name: body.name || 'New Session',
    genre: body.genre || 'fantasy',
    setting: body.setting || '',
    players: (body.players || []).map((p: Partial<Session['players'][0]>) => ({
      ...p,
      ocean: p.ocean || { ...DEFAULT_OCEAN },
      actionsObserved: 0,
      hp: p.hp || 20,
      maxHp: p.maxHp || 20,
      level: p.level || 1,
    })),
    currentScene: null,
    history: [],
    messages: [],
    currentProposal: null,
    consensusThreshold: body.consensusThreshold || 'majority',
    status: 'setup',
    memory: createMemory(),
    world: {},
    deliberation: { ...DEFAULT_DELIBERATION },
    config: {
      ...DEFAULT_SESSION_CONFIG,
      ...body.config,
    },
  };

  setSession(session);
  return NextResponse.json(session);
}

// PUT /api/session — update a session
export async function PUT(request: Request) {
  const body = await request.json();
  const session = getSession(body.id);
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  // Selective merge — don't blindly overwrite everything
  if (body.name !== undefined) session.name = body.name;
  if (body.genre !== undefined) session.genre = body.genre;
  if (body.setting !== undefined) session.setting = body.setting;
  if (body.consensusThreshold !== undefined) session.consensusThreshold = body.consensusThreshold;
  if (body.players !== undefined) {
    session.players = body.players.map((p: Partial<Session['players'][0]>) => ({
      ...p,
      ocean: p.ocean || { ...DEFAULT_OCEAN },
      actionsObserved: p.actionsObserved || 0,
      hp: p.hp ?? 20,
      maxHp: p.maxHp ?? 20,
      level: p.level ?? 1,
    }));
  }
  if (body.config !== undefined) {
    session.config = { ...session.config, ...body.config };
  }

  setSession(session);
  return NextResponse.json(session);
}

// DELETE /api/session?id=xxx
export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  deleteSession(id);
  return NextResponse.json({ ok: true });
}
