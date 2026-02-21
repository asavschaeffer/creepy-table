import { NextResponse } from 'next/server';
import { getSession } from '@/lib/game/state';
import {
  startGame,
  handleHumanMessage,
  handleHumanVote,
  pauseGame,
  resumeGame,
  setSpeed,
} from '@/lib/game/deliberation';

/**
 * POST /api/game — the unified game control endpoint.
 * 
 * Actions:
 * - start: Begin the game (generate opening scene, start deliberation)
 * - message: Human player sends a message
 * - vote: Human player votes on a proposal
 * - pause: Pause the game loop
 * - resume: Resume the game loop
 * - speed: Change the game speed
 */
export async function POST(request: Request) {
  const body = await request.json();
  const { sessionId, action } = body;

  if (!sessionId || !action) {
    return NextResponse.json({ error: 'Missing sessionId or action' }, { status: 400 });
  }

  const session = getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  try {
    switch (action) {
      case 'start': {
        if (session.status !== 'setup' && session.status !== 'paused') {
          return NextResponse.json({ error: 'Session already active' }, { status: 400 });
        }
        // Fire and forget — the loop runs asynchronously
        startGame(sessionId).catch(err => {
          console.error('Game start failed:', err);
        });
        return NextResponse.json({ ok: true, status: 'starting' });
      }

      case 'message': {
        const { playerId, content } = body;
        if (!playerId || !content) {
          return NextResponse.json({ error: 'Missing playerId or content' }, { status: 400 });
        }
        // Fire and forget — the message processing + loop continuation is async
        handleHumanMessage(sessionId, playerId, content).catch(err => {
          console.error('Message handling failed:', err);
        });
        return NextResponse.json({ ok: true });
      }

      case 'vote': {
        const { playerId, vote } = body;
        if (!playerId || !vote) {
          return NextResponse.json({ error: 'Missing playerId or vote' }, { status: 400 });
        }
        if (vote !== 'approve' && vote !== 'reject') {
          return NextResponse.json({ error: 'Vote must be approve or reject' }, { status: 400 });
        }
        handleHumanVote(sessionId, playerId, vote).catch(err => {
          console.error('Vote handling failed:', err);
        });
        return NextResponse.json({ ok: true });
      }

      case 'pause': {
        pauseGame(sessionId);
        return NextResponse.json({ ok: true, status: 'paused' });
      }

      case 'resume': {
        resumeGame(sessionId);
        return NextResponse.json({ ok: true, status: 'active' });
      }

      case 'speed': {
        const { speed } = body;
        if (typeof speed !== 'number') {
          return NextResponse.json({ error: 'Missing speed value' }, { status: 400 });
        }
        setSpeed(sessionId, speed);
        return NextResponse.json({ ok: true, speed: session.config.speed });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
