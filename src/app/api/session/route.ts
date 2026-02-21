import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { Session } from '@/types';
import { getSession, setSession, getAllSessions, deleteSession } from '@/lib/game/state';

export async function GET() {
  return NextResponse.json(getAllSessions());
}

export async function POST(request: Request) {
  const body = await request.json();

  const session: Session = {
    id: uuidv4(),
    name: body.name || 'New Session',
    genre: body.genre || 'fantasy',
    setting: body.setting || '',
    players: body.players || [],
    currentScene: null,
    history: [],
    councilLog: [],
    currentProposal: null,
    consensusThreshold: body.consensusThreshold || 'majority',
    status: 'setup',
  };

  setSession(session);
  return NextResponse.json(session);
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  deleteSession(id);
  return NextResponse.json({ ok: true });
}

export async function PUT(request: Request) {
  const body = await request.json();
  const session = getSession(body.id);
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const updated = { ...session, ...body };
  setSession(updated);
  return NextResponse.json(updated);
}
