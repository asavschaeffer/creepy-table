import {
  Session,
  GameMessage,
  ValidationResult,
  OceanScores,
} from '@/types';
import { generateJSON, generateText } from '@/lib/ai/client';
import { getRelationship } from '@/lib/game/memory';

/**
 * The Validation Layer.
 * 
 * An invisible observer that reads all game messages and:
 * 1. Detects when proposals are being made naturally in conversation
 * 2. Detects when consensus emerges from discussion
 * 3. Grades players on the Big 5 (OCEAN) personality dimensions
 * 4. Decides when scenes should transition
 * 
 * This layer never surfaces to players — it's the analytical backbone
 * that reads the "game tape" and makes structural decisions.
 */

const VALIDATION_SYSTEM = `You are an analytical observer of a collaborative RPG session. You read the conversation and detect structural events (proposals, agreements, personality traits). You are precise and objective. You respond only in JSON.`;

// ─── Proposal Detection ────────────────────────────────────────────

/**
 * Analyze recent messages to detect if someone has made a proposal.
 * A proposal is when a player suggests a specific course of action
 * for the party to take — not just making conversation.
 */
export async function detectProposal(
  session: Session,
  recentMessages: GameMessage[]
): Promise<{ detected: boolean; action?: string; playerId?: string; playerName?: string }> {
  if (recentMessages.length === 0) return { detected: false };

  const messageText = recentMessages
    .filter(m => m.type === 'speak')
    .slice(-6)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  if (!messageText) return { detected: false };

  const prompt = `Scene: ${session.currentScene?.description}

Recent conversation:
${messageText}

Has anyone made a clear PROPOSAL for the party to act on? A proposal is a specific suggested action — not a question, not a vague idea, but a concrete "let's do X" or "I think we should Y".

Respond as JSON:
{
  "detected": true/false,
  "action": "the specific proposed action (if detected)",
  "playerName": "who proposed it (if detected)"
}

Only return detected: true if someone clearly proposed a concrete action.`;

  try {
    const result = await generateJSON<{
      detected: boolean;
      action?: string;
      playerName?: string;
    }>(prompt, {
      systemPrompt: VALIDATION_SYSTEM,
      maxTokens: 200,
      temperature: 0.3, // low temp for analytical precision
    });

    if (result.detected && result.playerName) {
      // Find the player ID from the name
      const player = session.players.find(p => p.name === result.playerName);
      return {
        detected: true,
        action: result.action,
        playerId: player?.id,
        playerName: result.playerName,
      };
    }
    return { detected: false };
  } catch {
    return { detected: false };
  }
}

// ─── Consensus Detection ───────────────────────────────────────────

/**
 * Detect if the group has reached natural consensus in conversation
 * (separate from the formal voting system).
 */
export async function detectConsensus(
  session: Session,
  recentMessages: GameMessage[]
): Promise<{ detected: boolean; type?: string; action?: string }> {
  const messageText = recentMessages
    .filter(m => m.type === 'speak' || m.type === 'vote')
    .slice(-10)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  if (!messageText) return { detected: false };

  const prompt = `Scene: ${session.currentScene?.description}

${session.currentProposal ? `Current proposal: "${session.currentProposal.action}"` : ''}

Recent conversation:
${messageText}

Has the group reached consensus on what to do? Look for:
- Explicit agreement ("Yes, let's do that", "I agree", "Sounds good")
- Implicit agreement (everyone discussing implementation details rather than debating)
- No dissent after a clear proposal

Respond as JSON:
{
  "detected": true/false,
  "type": "explicit_agreement" or "implicit_agreement",
  "action": "what they agreed on (if detected)"
}`;

  try {
    return await generateJSON(prompt, {
      systemPrompt: VALIDATION_SYSTEM,
      maxTokens: 200,
      temperature: 0.3,
    });
  } catch {
    return { detected: false };
  }
}

// ─── Big 5 (OCEAN) Personality Scoring ─────────────────────────────

/**
 * Analyze a player's recent behavior and update their OCEAN scores.
 * Called after each player takes a turn (think + speak).
 * 
 * This is the hidden assessment layer — players never see these scores,
 * but they accumulate over time to build a behavioral profile.
 */
export async function assessOCEAN(
  playerId: string,
  playerName: string,
  thought: string,
  speech: string,
  session: Session
): Promise<Partial<OceanScores>> {
  const recentBehavior = session.memory.short
    .filter(m => m.playerId === playerId)
    .slice(-10)
    .map(m => `[${m.type}] ${m.content}`)
    .join('\n');

  const prompt = `Player "${playerName}" just took a turn in a collaborative RPG.

Their internal thought: "${thought}"
What they said to the group: "${speech}"

Their recent behavior pattern:
${recentBehavior || '(first action)'}

Score adjustments for the Big Five personality traits based on THIS action.
Each adjustment should be between -5 and +5 (0 = no change).

- Openness: creativity, curiosity, willingness to try new/unusual approaches
- Conscientiousness: planning ahead, being thorough, following through
- Extraversion: taking initiative, speaking up, leading the group
- Agreeableness: cooperating, supporting others' ideas, compromising
- Neuroticism: expressing worry, hesitating, changing positions, risk aversion

Respond as JSON:
{
  "openness": number,
  "conscientiousness": number,
  "extraversion": number,
  "agreeableness": number,
  "neuroticism": number
}

Be conservative. Small adjustments. Only significant behavioral signals should move the needle.`;

  try {
    const adjustments = await generateJSON<OceanScores>(prompt, {
      systemPrompt: VALIDATION_SYSTEM,
      maxTokens: 100,
      temperature: 0.3,
    });

    // Clamp adjustments to [-5, 5]
    const clamped: Partial<OceanScores> = {};
    for (const key of ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'] as const) {
      const val = adjustments[key];
      if (typeof val === 'number' && val !== 0) {
        clamped[key] = Math.max(-5, Math.min(5, Math.round(val)));
      }
    }
    return clamped;
  } catch {
    return {};
  }
}

/**
 * Apply OCEAN adjustments to a player's scores. Clamps to [0, 100].
 */
export function applyOCEANAdjustments(
  currentScores: OceanScores,
  adjustments: Partial<OceanScores>,
  actionsObserved: number
): OceanScores {
  // Weight adjustments less as we observe more actions (scores stabilize)
  const weight = Math.max(0.3, 1 - (actionsObserved / 100));

  const result = { ...currentScores };
  for (const key of Object.keys(adjustments) as (keyof OceanScores)[]) {
    const adj = adjustments[key];
    if (adj !== undefined) {
      result[key] = Math.max(0, Math.min(100, result[key] + adj * weight));
    }
  }
  return result;
}

// ─── Therapist Notes ────────────────────────────────────────────────

/**
 * Generate or update a running therapist assessment for a player.
 * Takes the current assessment (if any) and the latest behavior,
 * returns an updated assessment that builds on previous observations.
 */
async function generateTherapistNote(
  playerId: string,
  playerName: string,
  thought: string,
  speech: string,
  session: Session
): Promise<string> {
  const currentAssessment = session.memory.playerNotes?.[playerId] || '';

  const prompt = `Player "${playerName}" in a collaborative RPG.

Their private thought: "${thought}"
What they said aloud: "${speech}"

${currentAssessment ? `Current assessment:\n${currentAssessment}` : 'No prior assessment.'}

${currentAssessment
    ? 'Update the assessment to incorporate this new behavior. Refine, don\'t repeat. If a pattern is strengthening, say so. If behavior contradicts the assessment, note the shift.'
    : 'Write an initial assessment of this player\'s interpersonal style based on this first observation.'
}

2-3 sentences, third person. Focus on how they relate to the group.`;

  const note = await generateText(prompt, {
    systemPrompt: 'You are a behavioral psychologist maintaining a running assessment of group dynamics participants. Be concise and clinical. Revise your assessment as new evidence comes in.',
    maxTokens: 120,
    temperature: 0.4,
  });

  return note.trim();
}

// ─── Relationship Assessment ──────────────────────────────────────

/**
 * Assess how a player's action affects their relationships with others.
 * Only fires when the speaker addressed or interacted with someone specific.
 */
async function assessRelationships(
  playerId: string,
  playerName: string,
  thought: string,
  speech: string,
  session: Session
): Promise<{ otherPlayerId: string; summary: string; sentiment: number }[]> {
  const otherPlayers = session.players
    .filter(p => p.id !== playerId)
    .map(p => {
      const rel = getRelationship(session.memory, playerId, p.id);
      return {
        id: p.id,
        name: p.name,
        currentRelationship: rel ? `${rel.summary} (sentiment: ${rel.sentiment})` : 'no prior interaction',
      };
    });

  // Quick check: does the speech reference another player?
  const mentionsOther = otherPlayers.some(p =>
    speech.toLowerCase().includes(p.name.toLowerCase())
  );
  // Also check for general interaction signals
  const hasInteractionSignals = /\b(agree|disagree|support|oppose|thank|trust|distrust|help|betray)\b/i.test(speech);

  if (!mentionsOther && !hasInteractionSignals) return [];

  const prompt = `Player "${playerName}" just acted in a collaborative RPG.

Their thought: "${thought}"
What they said: "${speech}"

Other players and current relationships:
${otherPlayers.map(p => `- ${p.name} (${p.id}): ${p.currentRelationship}`).join('\n')}

Did this action meaningfully affect any relationships? Only include players who were directly addressed, agreed/disagreed with, supported, or opposed.

Respond as JSON:
{
  "updates": [
    {
      "otherPlayerId": "player_id",
      "summary": "brief description of the relationship dynamic",
      "sentiment": number (-2 to 2: -2=hostile, -1=wary, 0=neutral, 1=friendly, 2=bonded)
    }
  ]
}

Return empty updates array if no relationships were meaningfully affected.`;

  try {
    const result = await generateJSON<{
      updates: { otherPlayerId: string; summary: string; sentiment: number }[];
    }>(prompt, {
      systemPrompt: VALIDATION_SYSTEM,
      maxTokens: 200,
      temperature: 0.3,
    });
    return (result.updates || []).map(u => ({
      ...u,
      sentiment: Math.max(-2, Math.min(2, Math.round(u.sentiment))),
    }));
  } catch {
    return [];
  }
}

// ─── Full Validation Pass ──────────────────────────────────────────

/**
 * Run a complete validation pass on the latest messages.
 * This is called after each player's turn to check for structural events.
 */
export async function validate(
  session: Session,
  latestMessages: GameMessage[]
): Promise<ValidationResult> {
  const result: ValidationResult = {
    proposalDetected: false,
    consensusDetected: false,
    oceanAdjustments: [],
    relationshipUpdates: [],
    sceneEndDetected: false,
  };

  // Only detect proposals if there isn't one active already
  if (!session.currentProposal) {
    const proposalCheck = await detectProposal(session, latestMessages);
    if (proposalCheck.detected) {
      result.proposalDetected = true;
      result.proposalAction = proposalCheck.action;
      result.proposalPlayerId = proposalCheck.playerId;
    }
  }

  // Check for consensus if there's an active proposal
  if (session.currentProposal) {
    const consensusCheck = await detectConsensus(session, latestMessages);
    if (consensusCheck.detected) {
      result.consensusDetected = true;
      result.consensusType = consensusCheck.type as 'explicit_agreement' | 'implicit_agreement';
    }
  }

  // OCEAN assessment + therapist note for the most recent player who spoke
  const lastSpeech = [...latestMessages].reverse().find(m => m.type === 'speak' && m.playerId);
  const lastThought = [...latestMessages].reverse().find(m => m.type === 'think' && m.playerId === lastSpeech?.playerId);

  if (lastSpeech && lastSpeech.playerId) {
    // Run OCEAN, therapist note, and relationship assessment in parallel
    const [oceanResult, noteResult, relResult] = await Promise.allSettled([
      assessOCEAN(
        lastSpeech.playerId,
        lastSpeech.playerName,
        lastThought?.content || '',
        lastSpeech.content,
        session
      ),
      generateTherapistNote(
        lastSpeech.playerId,
        lastSpeech.playerName,
        lastThought?.content || '',
        lastSpeech.content,
        session
      ),
      assessRelationships(
        lastSpeech.playerId,
        lastSpeech.playerName,
        lastThought?.content || '',
        lastSpeech.content,
        session
      ),
    ]);

    if (oceanResult.status === 'fulfilled' && Object.keys(oceanResult.value).length > 0) {
      result.oceanAdjustments.push({
        playerId: lastSpeech.playerId,
        adjustments: oceanResult.value,
        reasoning: `Based on thought/speech in scene ${session.currentScene?.sceneNumber}`,
      });
    }

    if (noteResult.status === 'fulfilled' && noteResult.value) {
      result.therapistNote = {
        playerId: lastSpeech.playerId,
        note: noteResult.value,
      };
    }

    if (relResult.status === 'fulfilled' && relResult.value.length > 0) {
      result.relationshipUpdates = relResult.value.map(u => ({
        playerId: lastSpeech.playerId!,
        otherPlayerId: u.otherPlayerId,
        summary: u.summary,
        sentiment: u.sentiment,
      }));
    }
  }

  return result;
}
