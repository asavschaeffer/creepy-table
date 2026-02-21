import { NextResponse } from 'next/server';
import { getSession, setSession } from '@/lib/game/state';
import { generateAIReasoning, generateAIMessage } from '@/lib/ai/reasoning';

export async function POST(request: Request) {
  const { sessionId, playerId, action } = await request.json();
  const session = getSession(sessionId);

  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const player = session.players.find((p) => p.id === playerId);
  if (!player || player.type !== 'ai') {
    return NextResponse.json({ error: 'AI player not found' }, { status: 404 });
  }

  if (!session.currentScene) {
    return NextResponse.json({ error: 'No active scene' }, { status: 400 });
  }

  if (action === 'reason') {
    try {
      const reasoning = await generateAIReasoning(
        player,
        session.currentScene,
        session.councilLog,
        session.history
      );
      player.currentReasoning = reasoning;
      setSession(session);
      return NextResponse.json({ reasoning });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return NextResponse.json({ error: `AI reasoning failed: ${message}` }, { status: 502 });
    }
  }

  if (action === 'speak') {
    try {
      const message = await generateAIMessage(
        player,
        session.currentScene,
        session.councilLog
      );

      const councilMessage = {
        id: `msg-${Date.now()}-${playerId}`,
        playerId: player.id,
        playerName: player.name,
        content: message,
        timestamp: Date.now(),
      };
      session.councilLog.push(councilMessage);
      setSession(session);
      return NextResponse.json({ message: councilMessage });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return NextResponse.json({ error: `AI speech failed: ${message}` }, { status: 502 });
    }
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
