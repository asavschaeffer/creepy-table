import { NextResponse } from 'next/server';
import { getSession, setSession } from '@/lib/game/state';
import { generateNextScene } from '@/lib/ai/scene';

export async function POST(request: Request) {
  const { sessionId, approvedAction } = await request.json();
  const session = getSession(sessionId);

  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  let description: string;
  try {
    ({ description } = await generateNextScene(
      session.genre,
      session.setting,
      session.currentScene,
      approvedAction,
      session.history
    ));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Scene generation failed: ${message}` }, { status: 502 });
  }

  session.currentScene = {
    description,
    timestamp: Date.now(),
  };
  session.status = 'active';
  setSession(session);

  return NextResponse.json(session);
}
