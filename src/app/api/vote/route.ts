import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getSession, setSession } from '@/lib/game/state';
import { checkConsensus } from '@/lib/game/consensus';
import { generateAIVote } from '@/lib/ai/voting';
import { generateAIReasoning } from '@/lib/ai/reasoning';

// Create a new proposal
export async function POST(request: Request) {
  const { sessionId, playerId, action } = await request.json();
  const session = getSession(sessionId);

  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const votes: Record<string, 'approve' | 'reject' | 'pending' | 'modify'> = {};
  for (const p of session.players) {
    votes[p.id] = p.id === playerId ? 'approve' : 'pending';
  }

  session.currentProposal = {
    id: uuidv4(),
    playerId,
    action,
    votes,
    modifications: [],
    status: 'voting',
  };
  setSession(session);

  // Trigger AI votes asynchronously
  triggerAIVotes(sessionId);

  return NextResponse.json(session);
}

// Cast a vote
export async function PUT(request: Request) {
  const { sessionId, playerId, vote } = await request.json();
  const session = getSession(sessionId);

  if (!session || !session.currentProposal) {
    return NextResponse.json({ error: 'No active proposal' }, { status: 404 });
  }

  session.currentProposal.votes[playerId] = vote;

  const result = checkConsensus(session.currentProposal, session);
  if (result !== 'pending') {
    session.currentProposal.status = result;

    if (result === 'approved') {
      session.history.push({
        scene: session.currentScene?.description || '',
        proposal: session.currentProposal.action,
        votes: { ...session.currentProposal.votes },
        outcome: 'approved',
        timestamp: Date.now(),
      });
    }
  }

  setSession(session);
  return NextResponse.json(session);
}

async function triggerAIVotes(sessionId: string) {
  const session = getSession(sessionId);
  if (!session || !session.currentProposal || !session.currentScene) return;

  const aiPlayers = session.players.filter(
    (p) => p.type === 'ai' && session.currentProposal!.votes[p.id] === 'pending'
  );

  for (const player of aiPlayers) {
    // Small delay to feel natural
    await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 2000));

    const latestSession = getSession(sessionId);
    if (!latestSession?.currentProposal || latestSession.currentProposal.status !== 'voting') {
      return;
    }

    // Generate reasoning first
    const reasoning = await generateAIReasoning(
      player,
      latestSession.currentScene!,
      latestSession.councilLog,
      latestSession.history
    );
    player.currentReasoning = reasoning;

    // Then vote
    const { vote } = await generateAIVote(player, latestSession.currentProposal, reasoning);
    latestSession.currentProposal.votes[player.id] = vote;

    const result = checkConsensus(latestSession.currentProposal, latestSession);
    if (result !== 'pending') {
      latestSession.currentProposal.status = result;
      if (result === 'approved') {
        latestSession.history.push({
          scene: latestSession.currentScene?.description || '',
          proposal: latestSession.currentProposal.action,
          votes: { ...latestSession.currentProposal.votes },
          outcome: 'approved',
          timestamp: Date.now(),
        });
      }
    }

    setSession(latestSession);
  }
}
