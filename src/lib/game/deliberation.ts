import {
  Session,
  GameMessage,
  Player,
  Proposal,
  DiceRollData,
  DEFAULT_DELIBERATION,
} from '@/types';
import {
  narrate,
  generatePlayerThought,
  generatePlayerSpeech,
  generatePlayerVote,
} from '@/lib/ai/dm';
import { shouldPlayerRespond } from '@/lib/ai/player';
import { validate } from './validation';
import { applyOCEANAdjustments } from './validation';
import { resolveAction } from './resolution';
import { addToShortTerm, flushToLongTerm, setRelationship } from './memory';
import { getSession, setSession, broadcastSSE } from './state';
import { checkConsensus } from './consensus';

// ─── Message Factory ───────────────────────────────────────────────

function msg(
  type: GameMessage['type'],
  content: string,
  playerId: string | null = null,
  playerName = 'DM',
  metadata?: GameMessage['metadata']
): GameMessage {
  return {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    playerId,
    playerName,
    content,
    metadata,
    timestamp: Date.now(),
  };
}

function addMessage(session: Session, message: GameMessage): void {
  session.messages.push(message);
  addToShortTerm(session.memory, message);
  broadcastSSE(session.id, 'message', message);
}

// ─── Game Lifecycle ────────────────────────────────────────────────

/**
 * Start a new game session. Generates the opening scene.
 */
export async function startGame(sessionId: string): Promise<void> {
  const session = getSession(sessionId);
  if (!session) throw new Error('Session not found');

  session.status = 'active';
  session.deliberation = { ...DEFAULT_DELIBERATION, phase: 'scene_presented', running: true };

  // Generate opening scene
  let scene;
  try {
    const description = await narrate('opening', { session });
    scene = {
      id: `scene_${Date.now()}`,
      description,
      timestamp: Date.now(),
      sceneNumber: (session.history.length || 0) + 1,
    };
  } catch (err) {
    const errorDetail = err instanceof Error ? err.message : 'Unknown AI error';
    console.error(`[Game] Failed to generate opening scene:`, errorDetail);
    const errorMsg = msg(
      'system',
      `[AI Error] Failed to generate opening scene: ${errorDetail}`
    );
    addMessage(session, errorMsg);
    broadcastSSE(session.id, 'game_error', { error: errorDetail });
    session.status = 'paused';
    session.deliberation.running = false;
    setSession(session);
    return;
  }
  session.currentScene = scene;

  // Announce scene
  const sceneMsg = msg('scene_start', scene.description);
  addMessage(session, sceneMsg);

  setSession(session);
  broadcastSSE(session.id, 'scene_start', { scene });

  // If auto-play, start the deliberation loop
  if (session.config.autoPlay || session.players.every(p => p.type === 'ai')) {
    // Small delay for the scene to be displayed
    setTimeout(() => runDeliberationLoop(sessionId), 1500);
  }
}

/**
 * The main deliberation loop. Uses a reactive conversation model:
 * after any message, each AI player decides whether to respond.
 * Players speak in shuffled order and can stay silent.
 */
export async function runDeliberationLoop(sessionId: string): Promise<void> {
  const session = getSession(sessionId);
  if (!session || session.status !== 'active') return;
  if (!session.deliberation.running) return;

  const speed = session.config.speed;
  const baseDelay = Math.max(500, 2000 / speed);
  const maxSilentRounds = 2; // How many consecutive rounds of total silence before DM prompts
  let silentRounds = 0;

  session.deliberation.phase = 'deliberating';
  setSession(session);

  // Keep the conversation going reactively
  while (true) {
    const currentSession = getSession(sessionId);
    if (!currentSession || !currentSession.deliberation.running) return;

    // Get AI players and shuffle their order
    const aiPlayers = currentSession.players.filter(p => p.type === 'ai');
    const shuffled = shuffleArray(aiPlayers);

    // Check if there are human players who should get a chance to speak
    const hasHumans = currentSession.players.some(p => p.type === 'human');
    if (hasHumans && !currentSession.config.autoPlay) {
      // Pause for human input — broadcast waiting state
      currentSession.deliberation.currentStep = 'waiting';
      setSession(currentSession);
      broadcastSSE(sessionId, 'state_update', {
        phase: 'deliberating',
        waitingForHuman: true,
      });
      return; // Human will trigger AI responses via handleHumanMessage
    }

    let anyoneResponded = false;

    for (const player of shuffled) {
      const freshSession = getSession(sessionId);
      if (!freshSession || !freshSession.deliberation.running) return;

      // Ask the player if they want to respond
      const { respond, reason } = await shouldPlayerRespond(player, freshSession);
      if (!respond) {
        // Broadcast that this player passed — visible on their avatar
        broadcastSSE(sessionId, 'state_update', {
          currentPlayer: player.id,
          step: 'passed',
          passedReason: reason,
        });
        await delay(baseDelay * 0.3);
        continue;
      }

      anyoneResponded = true;

      // AI player's turn: think, then speak
      await runPlayerTurn(sessionId, player, baseDelay);

      // Check if a proposal was initiated (runPlayerTurn handles detection)
      const afterSession = getSession(sessionId);
      if (!afterSession || !afterSession.deliberation.running) return;
      if (afterSession.deliberation.phase !== 'deliberating') return;
    }

    if (anyoneResponded) {
      silentRounds = 0;
    } else {
      silentRounds++;
    }

    // If nobody has anything to say, DM prompts for action
    if (silentRounds >= maxSilentRounds) {
      const finalSession = getSession(sessionId);
      if (finalSession && finalSession.deliberation.running) {
        const promptMsg = msg(
          'dm_narration',
          'The group has been deliberating for a while. The moment calls for a decision — what will the party do?'
        );
        addMessage(finalSession, promptMsg);
        setSession(finalSession);
        silentRounds = 0;
      }
    }

    await delay(baseDelay);
  }
}

/**
 * Run a single AI player's think + speak turn.
 * Handles errors, validation, proposals, and OCEAN updates.
 */
async function runPlayerTurn(
  sessionId: string,
  player: Player,
  baseDelay: number
): Promise<void> {
  const currentSession = getSession(sessionId);
  if (!currentSession) return;

  // Thinking phase
  currentSession.deliberation.currentStep = 'thinking';
  setSession(currentSession);
  broadcastSSE(sessionId, 'state_update', {
    phase: 'deliberating',
    currentPlayer: player.id,
    step: 'thinking',
  });

  await delay(baseDelay * 0.5);

  let thought: string;
  try {
    thought = await generatePlayerThought(player, currentSession);
  } catch (err) {
    const errorDetail = err instanceof Error ? err.message : 'Unknown AI error';
    console.error(`[Deliberation] AI thought generation failed for ${player.name}:`, errorDetail);
    broadcastSSE(sessionId, 'state_update', {
      phase: 'deliberating',
      currentPlayer: player.id,
      step: 'error',
      error: errorDetail,
    });
    const errorMsg = msg(
      'system',
      `[AI Error] ${player.name}'s provider failed: ${errorDetail}`,
      player.id,
      player.name
    );
    addMessage(currentSession, errorMsg);
    setSession(currentSession);
    return;
  }
  const thoughtMsg = msg('think', thought, player.id, player.name);
  addMessage(currentSession, thoughtMsg);

  await delay(baseDelay);

  // Speaking phase
  currentSession.deliberation.currentStep = 'speaking';
  setSession(currentSession);
  broadcastSSE(sessionId, 'state_update', {
    phase: 'deliberating',
    currentPlayer: player.id,
    step: 'speaking',
  });

  let speech: string;
  try {
    speech = await generatePlayerSpeech(player, currentSession, thought);
  } catch (err) {
    const errorDetail = err instanceof Error ? err.message : 'Unknown AI error';
    console.error(`[Deliberation] AI speech generation failed for ${player.name}:`, errorDetail);
    broadcastSSE(sessionId, 'state_update', {
      phase: 'deliberating',
      currentPlayer: player.id,
      step: 'error',
      error: errorDetail,
    });
    const errorMsg = msg(
      'system',
      `[AI Error] ${player.name}'s provider failed: ${errorDetail}`,
      player.id,
      player.name
    );
    addMessage(currentSession, errorMsg);
    setSession(currentSession);
    return;
  }
  const speechMsg = msg('speak', speech, player.id, player.name);
  addMessage(currentSession, speechMsg);
  setSession(currentSession);

  // Run validation layer (detect proposals, assess OCEAN, generate therapist note)
  const validationResult = await validate(currentSession, [thoughtMsg, speechMsg]);

  // Apply OCEAN adjustments
  for (const adj of validationResult.oceanAdjustments) {
    const p = currentSession.players.find(pl => pl.id === adj.playerId);
    if (p) {
      p.ocean = applyOCEANAdjustments(p.ocean, adj.adjustments, p.actionsObserved);
      p.actionsObserved++;
      broadcastSSE(sessionId, 'ocean_update', {
        playerId: p.id,
        ocean: p.ocean,
        actionsObserved: p.actionsObserved,
      });
    }
  }

  // Store therapist note
  if (validationResult.therapistNote) {
    const { playerId: notePlayerId, note } = validationResult.therapistNote;
    if (!currentSession.memory.playerNotes) currentSession.memory.playerNotes = {};
    currentSession.memory.playerNotes[notePlayerId] = note;
  }

  // Store relationship updates
  if (validationResult.relationshipUpdates.length > 0) {
    for (const update of validationResult.relationshipUpdates) {
      setRelationship(currentSession.memory, update.playerId, update.otherPlayerId, {
        summary: update.summary,
        sentiment: update.sentiment,
        lastScene: currentSession.currentScene?.sceneNumber || 0,
      });
    }
  }

  // If a proposal was detected, initiate voting
  if (validationResult.proposalDetected && validationResult.proposalAction) {
    await initiateProposal(
      currentSession,
      validationResult.proposalPlayerId || player.id,
      validationResult.proposalAction
    );
    setSession(currentSession);

    const approved = await runVoting(sessionId);
    if (approved) {
      await resolveAndAdvance(sessionId);
      return; // Scene changed, loop will restart
    }
  }

  await delay(baseDelay * 0.5);
}

// ─── Human Player Turn ─────────────────────────────────────────────

/**
 * Process a human player's message, then let AI players react naturally.
 */
export async function handleHumanMessage(
  sessionId: string,
  playerId: string,
  content: string
): Promise<void> {
  const session = getSession(sessionId);
  if (!session) throw new Error('Session not found');

  const player = session.players.find(p => p.id === playerId);
  if (!player) throw new Error('Player not found');

  const speed = session.config.speed;
  const baseDelay = Math.max(500, 2000 / speed);

  // Add human speech
  const speechMsg = msg('speak', content, player.id, player.name);
  addMessage(session, speechMsg);

  // Run validation on the human's message
  const recentMessages = session.memory.short.slice(-6);
  const validationResult = await validate(session, recentMessages);

  // Apply OCEAN
  for (const adj of validationResult.oceanAdjustments) {
    const p = session.players.find(pl => pl.id === adj.playerId);
    if (p) {
      p.ocean = applyOCEANAdjustments(p.ocean, adj.adjustments, p.actionsObserved);
      p.actionsObserved++;
    }
  }

  // Store therapist note for human player
  if (validationResult.therapistNote) {
    const { playerId: notePlayerId, note } = validationResult.therapistNote;
    if (!session.memory.playerNotes) session.memory.playerNotes = {};
    session.memory.playerNotes[notePlayerId] = note;
  }

  // Store relationship updates for human player
  if (validationResult.relationshipUpdates.length > 0) {
    for (const update of validationResult.relationshipUpdates) {
      setRelationship(session.memory, update.playerId, update.otherPlayerId, {
        summary: update.summary,
        sentiment: update.sentiment,
        lastScene: session.currentScene?.sceneNumber || 0,
      });
    }
  }

  // Check for proposal from the human
  if (validationResult.proposalDetected && validationResult.proposalAction && !session.currentProposal) {
    await initiateProposal(
      session,
      validationResult.proposalPlayerId || playerId,
      validationResult.proposalAction
    );
    setSession(session);

    const approved = await runVoting(sessionId);
    if (approved) {
      await resolveAndAdvance(sessionId);
      return;
    }
  }

  setSession(session);

  // Now let AI players react to the human's message
  if (session.deliberation.running) {
    const aiPlayers = session.players.filter(p => p.type === 'ai');
    const shuffled = shuffleArray(aiPlayers);

    for (const aiPlayer of shuffled) {
      const freshSession = getSession(sessionId);
      if (!freshSession || !freshSession.deliberation.running) return;

      const { respond, reason } = await shouldPlayerRespond(aiPlayer, freshSession);
      if (!respond) {
        broadcastSSE(sessionId, 'state_update', {
          currentPlayer: aiPlayer.id,
          step: 'passed',
          passedReason: reason,
        });
        await delay(baseDelay * 0.3);
        continue;
      }

      await runPlayerTurn(sessionId, aiPlayer, baseDelay);

      // Check if a proposal/resolution happened
      const afterSession = getSession(sessionId);
      if (!afterSession || !afterSession.deliberation.running) return;
      if (afterSession.deliberation.phase !== 'deliberating') return;
    }

    // After all AI players have had a chance, wait for more human input
    const finalSession = getSession(sessionId);
    if (finalSession && finalSession.deliberation.running) {
      finalSession.deliberation.currentStep = 'waiting';
      setSession(finalSession);
      broadcastSSE(sessionId, 'state_update', {
        phase: 'deliberating',
        waitingForHuman: true,
      });
    }
  }
}

// ─── Proposal & Voting ─────────────────────────────────────────────

async function initiateProposal(
  session: Session,
  playerId: string,
  action: string
): Promise<void> {
  const player = session.players.find(p => p.id === playerId);
  if (!player) return;

  const proposal: Proposal = {
    id: `prop_${Date.now()}`,
    playerId,
    playerName: player.name,
    action,
    votes: {},
    status: 'voting',
    detectedAt: Date.now(),
  };

  // Initialize votes as pending for all players
  for (const p of session.players) {
    proposal.votes[p.id] = 'pending';
  }
  // Proposer auto-approves
  proposal.votes[playerId] = 'approve';

  session.currentProposal = proposal;
  session.deliberation.phase = 'proposal_active';

  const proposalMsg = msg(
    'propose',
    `${player.name} proposes: "${action}"`,
    playerId,
    player.name,
    { kind: 'proposal', proposalId: proposal.id, action }
  );
  addMessage(session, proposalMsg);

  broadcastSSE(session.id, 'proposal_detected', { proposal });
}

/**
 * Run the voting phase. AI players vote automatically.
 * Returns true if the proposal was approved.
 */
async function runVoting(sessionId: string): Promise<boolean> {
  const session = getSession(sessionId);
  if (!session || !session.currentProposal) return false;

  session.deliberation.currentStep = 'voting';
  setSession(session);

  const proposal = session.currentProposal;
  const speed = session.config.speed;
  const voteDelay = Math.max(300, 1000 / speed);

  // Each AI player votes
  for (const player of session.players) {
    if (player.id === proposal.playerId) continue; // proposer already approved
    if (player.type === 'human') continue; // humans vote via UI

    const currentSession = getSession(sessionId);
    if (!currentSession || !currentSession.currentProposal) return false;

    await delay(voteDelay);

    // Broadcast thinking state for this voter
    broadcastSSE(sessionId, 'state_update', {
      phase: 'proposal_active',
      currentPlayer: player.id,
      step: 'thinking',
    });

    // Generate thought about the proposal
    let thought: string;
    try {
      thought = await generatePlayerThought(player, currentSession);
    } catch (err) {
      const errorDetail = err instanceof Error ? err.message : 'Unknown AI error';
      console.error(`[Voting] AI thought generation failed for ${player.name}:`, errorDetail);
      broadcastSSE(sessionId, 'state_update', {
        phase: 'proposal_active',
        currentPlayer: player.id,
        step: 'error',
        error: errorDetail,
      });
      const errorMsg = msg(
        'system',
        `[AI Error] ${player.name}'s provider failed during vote: ${errorDetail}`,
        player.id,
        player.name
      );
      addMessage(currentSession, errorMsg);
      // Default to approve on failure to not block the game
      currentSession.currentProposal!.votes[player.id] = 'approve';
      setSession(currentSession);
      continue;
    }
    const thoughtMsg = msg('think', thought, player.id, player.name);
    addMessage(currentSession, thoughtMsg);

    // Generate vote
    let vote: 'approve' | 'reject';
    let reasoning: string;
    try {
      const voteResult = await generatePlayerVote(
        player,
        { action: proposal.action, playerName: proposal.playerName },
        currentSession
      );
      vote = voteResult.vote;
      reasoning = voteResult.reasoning;
    } catch (err) {
      const errorDetail = err instanceof Error ? err.message : 'Unknown AI error';
      console.error(`[Voting] AI vote generation failed for ${player.name}:`, errorDetail);
      broadcastSSE(sessionId, 'state_update', {
        phase: 'proposal_active',
        currentPlayer: player.id,
        step: 'error',
        error: errorDetail,
      });
      const errorMsg = msg(
        'system',
        `[AI Error] ${player.name}'s provider failed during vote: ${errorDetail}`,
        player.id,
        player.name
      );
      addMessage(currentSession, errorMsg);
      // Default to approve on failure
      vote = 'approve';
      reasoning = '(AI provider error — defaulted to approve)';
    }

    currentSession.currentProposal!.votes[player.id] = vote;

    const voteMsg = msg(
      'vote',
      `${player.name} votes: ${vote.toUpperCase()} — ${reasoning}`,
      player.id,
      player.name,
      { kind: 'vote', proposalId: proposal.id, vote, reasoning }
    );
    addMessage(currentSession, voteMsg);
    setSession(currentSession);

    // Check consensus after each vote
    const result = checkConsensus(currentSession.currentProposal!, currentSession);
    if (result === 'approved') {
      currentSession.currentProposal!.status = 'approved';
      broadcastSSE(sessionId, 'consensus_reached', {
        proposal: currentSession.currentProposal,
        result: 'approved',
      });
      setSession(currentSession);
      return true;
    } else if (result === 'rejected') {
      currentSession.currentProposal!.status = 'rejected';
      const rejectMsg = msg('dm_narration', `The proposal was rejected. The party continues deliberating.`);
      addMessage(currentSession, rejectMsg);
      currentSession.currentProposal = null;
      currentSession.deliberation.phase = 'deliberating';
      broadcastSSE(sessionId, 'consensus_reached', {
        proposal: currentSession.currentProposal,
        result: 'rejected',
      });
      setSession(currentSession);
      return false;
    }
  }

  // Check if we're waiting on human votes
  const currentSession = getSession(sessionId);
  if (currentSession?.currentProposal) {
    const hasPendingHumans = currentSession.players
      .filter(p => p.type === 'human')
      .some(p => currentSession.currentProposal?.votes[p.id] === 'pending');

    if (hasPendingHumans) {
      broadcastSSE(sessionId, 'state_update', {
        phase: 'proposal_active',
        waitingForHumanVotes: true,
      });
      return false; // Will be resolved when human votes come in via API
    }
  }

  return false;
}

/**
 * Process a human player's vote on the current proposal.
 */
export async function handleHumanVote(
  sessionId: string,
  playerId: string,
  vote: 'approve' | 'reject'
): Promise<void> {
  const session = getSession(sessionId);
  if (!session || !session.currentProposal) throw new Error('No active proposal');

  const player = session.players.find(p => p.id === playerId);
  if (!player) throw new Error('Player not found');

  session.currentProposal.votes[playerId] = vote;

  const voteMsg = msg(
    'vote',
    `${player.name} votes: ${vote.toUpperCase()}`,
    playerId,
    player.name,
    { kind: 'vote', proposalId: session.currentProposal.id, vote, reasoning: '' }
  );
  addMessage(session, voteMsg);
  setSession(session);

  // Check consensus
  const result = checkConsensus(session.currentProposal, session);
  if (result === 'approved') {
    session.currentProposal.status = 'approved';
    broadcastSSE(sessionId, 'consensus_reached', {
      proposal: session.currentProposal,
      result: 'approved',
    });
    setSession(session);
    await resolveAndAdvance(sessionId);
  } else if (result === 'rejected') {
    session.currentProposal.status = 'rejected';
    const rejectMsg = msg('dm_narration', 'The proposal was rejected. The party continues deliberating.');
    addMessage(session, rejectMsg);
    session.currentProposal = null;
    session.deliberation.phase = 'deliberating';
    setSession(session);
    // Resume deliberation
    if (session.deliberation.running) {
      setTimeout(() => runDeliberationLoop(sessionId), 1000);
    }
  }
}

// ─── Resolution & Scene Advancement ────────────────────────────────

async function resolveAndAdvance(sessionId: string): Promise<void> {
  const session = getSession(sessionId);
  if (!session || !session.currentProposal) return;

  session.deliberation.phase = 'resolving';
  setSession(session);

  const proposal = session.currentProposal;

  // Resolve the action with dice
  const { diceRoll, outcome, stateChanges } = await resolveAction(
    session,
    proposal.action,
    proposal.playerId
  );

  // Add the resolution messages to session
  const diceMsg = msg(
    'dice_roll',
    `${proposal.playerName} rolls: ${diceRoll.roll} (d20) = ${diceRoll.total} vs DC ${diceRoll.dc} — ${diceRoll.success ? 'SUCCESS!' : 'FAILURE!'}`,
    null,
    'DM',
    diceRoll
  );
  addMessage(session, diceMsg);

  const outcomeMsg = msg('dm_narration', outcome);
  addMessage(session, outcomeMsg);

  // Record in history
  session.history.push({
    sceneId: session.currentScene?.id || '',
    sceneNumber: session.currentScene?.sceneNumber || 0,
    sceneDescription: session.currentScene?.description || '',
    proposal: proposal.action,
    votes: Object.fromEntries(
      Object.entries(proposal.votes).filter(([, v]) => v !== 'pending')
    ) as Record<string, 'approve' | 'reject'>,
    outcome,
    diceRoll,
    playerActions: session.memory.short
      .filter(m => m.type === 'speak' && m.playerId)
      .map(m => ({
        playerId: m.playerId!,
        playerName: m.playerName,
        summary: m.content,
      })),
    timestamp: Date.now(),
  });

  // Clear proposal
  session.currentProposal = null;

  // Compress and advance scene
  session.deliberation.phase = 'narrating';
  setSession(session);

  // Compress current scene to long-term memory
  await flushToLongTerm(session);

  // Generate next scene
  let nextScene;
  try {
    const description = await narrate('scene', { session, previousOutcome: outcome });
    nextScene = {
      id: `scene_${Date.now()}`,
      description,
      timestamp: Date.now(),
      sceneNumber: (session.history.length || 0) + 1,
    };
  } catch (err) {
    const errorDetail = err instanceof Error ? err.message : 'Unknown AI error';
    console.error(`[Game] Failed to generate next scene:`, errorDetail);
    const errorMsg = msg(
      'system',
      `[AI Error] Failed to generate next scene: ${errorDetail}`
    );
    addMessage(session, errorMsg);
    broadcastSSE(session.id, 'game_error', { error: errorDetail });
    session.status = 'paused';
    session.deliberation.running = false;
    setSession(session);
    return;
  }
  session.currentScene = nextScene;

  const sceneMsg = msg('scene_start', nextScene.description);
  addMessage(session, sceneMsg);

  // Reset deliberation state
  session.deliberation = {
    ...DEFAULT_DELIBERATION,
    phase: 'scene_presented',
    running: true,
  };

  setSession(session);
  broadcastSSE(sessionId, 'scene_start', { scene: nextScene });

  // Continue the loop
  const speed = session.config.speed;
  const sceneDelay = Math.max(1000, 3000 / speed);
  setTimeout(() => runDeliberationLoop(sessionId), sceneDelay);
}

// ─── Controls ──────────────────────────────────────────────────────

export function pauseGame(sessionId: string): void {
  const session = getSession(sessionId);
  if (!session) return;
  session.deliberation.running = false;
  session.status = 'paused';
  setSession(session);
  broadcastSSE(sessionId, 'state_update', { status: 'paused' });
}

export function resumeGame(sessionId: string): void {
  const session = getSession(sessionId);
  if (!session) return;
  session.deliberation.running = true;
  session.status = 'active';
  setSession(session);
  broadcastSSE(sessionId, 'state_update', { status: 'active' });
  runDeliberationLoop(sessionId);
}

export function setSpeed(sessionId: string, speed: number): void {
  const session = getSession(sessionId);
  if (!session) return;
  session.config.speed = Math.max(0.5, Math.min(4, speed));
  setSession(session);
  broadcastSSE(sessionId, 'state_update', { speed: session.config.speed });
}

// ─── Utility ───────────────────────────────────────────────────────

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Fisher-Yates shuffle (returns a new array). */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
