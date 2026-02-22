import {
  Session,
  Scene,
  GameMessage,
  DiceRollData,
  Player,
  SceneRecord,
} from '@/types';
import { generateText, generateJSON, generateWithTools, ToolDefinition } from './client';
import {
  formatChronicleForDM,
  formatChronicleForPlayer,
  formatWorldFacts,
  formatRelationshipsForPlayer,
  getRelationship,
} from '@/lib/game/memory';

const DM_SYSTEM = `You are a laconic narrator for a tabletop RPG. Evocative, vivid, never verbose. One to two sentences maximum. Third person. Never break character. Never address the players directly.`;

const DM_MODEL = 'claude-sonnet-4-6'; // DM always uses the strongest model

// ─── Unified Narration ─────────────────────────────────────────────

export type NarrationType = 'opening' | 'scene' | 'outcome';

export interface NarrateContext {
  session: Session;
  /** For 'scene': the outcome text that led to this new scene */
  previousOutcome?: string;
  /** For 'outcome': the action attempted */
  action?: string;
  /** For 'outcome': dice roll data */
  diceRoll?: DiceRollData;
  /** For 'outcome': the acting player */
  player?: Player;
}

/**
 * Single narration primitive. The DM annotates what's happening.
 * Returns short, evocative prose (1-2 sentences).
 */
export async function narrate(type: NarrationType, ctx: NarrateContext): Promise<string> {
  const { session } = ctx;

  const playerSummary = session.players
    .map(p => `- ${p.name} (${p.role}): HP ${p.hp}/${p.maxHp}. Items: ${p.inventory.join(', ') || 'none'}`)
    .join('\n');

  const chronicle = formatChronicleForDM(session.memory);
  const worldFacts = formatWorldFacts(session.memory);
  const contextBlock = [chronicle, worldFacts].filter(Boolean).join('\n');

  let prompt: string;

  switch (type) {
    case 'opening':
      prompt = `Genre: ${session.genre}
Setting: ${session.setting}
${contextBlock ? `\n${contextBlock}\n` : ''}
Players:
${playerSummary}

Set the opening scene. Environment, atmosphere, a hint of what awaits. One to two sentences.`;
      break;

    case 'scene':
      prompt = `Genre: ${session.genre}
Setting: ${session.setting}
${contextBlock ? `\n${contextBlock}\n` : ''}
Previous scene: ${session.currentScene?.description}
What just happened: ${ctx.previousOutcome}

Party:
${playerSummary}

Narrate the next scene. What does the party encounter now? One to two sentences.`;
      break;

    case 'outcome': {
      const recentSpeech = session.memory.short
        .filter(m => m.type === 'speak')
        .slice(-5)
        .map(m => `${m.playerName}: ${m.content}`)
        .join('\n');

      prompt = `Scene: ${session.currentScene?.description}
${recentSpeech ? `\nRecent:\n${recentSpeech}\n` : ''}
${ctx.player?.name} (${ctx.player?.role}) attempted: "${ctx.action}"
Dice: ${ctx.diceRoll?.roll} (d20) = ${ctx.diceRoll?.total} vs DC ${ctx.diceRoll?.dc} — ${ctx.diceRoll?.success ? 'SUCCESS' : 'FAILURE'}

What happens? One vivid sentence.`;
      break;
    }
  }

  return generateText(prompt, {
    model: DM_MODEL,
    systemPrompt: DM_SYSTEM,
    maxTokens: 150,
  });
}

// ─── Action Resolution ─────────────────────────────────────────────

interface DCResult {
  dc: number;
  reasoning: string;
}

/**
 * DM determines the difficulty class for a proposed action.
 */
export async function determineDC(
  action: string,
  scene: Scene,
  player: Player
): Promise<DCResult> {
  const prompt = `Scene: ${scene.description}

Player "${player.name}" (${player.role}) wants to: "${action}"

Determine the Difficulty Class (DC) for this action. Use standard D&D scaling:
- 5 = Very Easy
- 10 = Easy
- 15 = Medium
- 20 = Hard
- 25 = Very Hard

Respond as JSON: { "dc": number, "reasoning": "brief explanation" }`;

  try {
    return await generateJSON<DCResult>(prompt, {
      model: DM_MODEL,
      systemPrompt: DM_SYSTEM,
      maxTokens: 200,
    });
  } catch {
    return { dc: 13, reasoning: 'Default difficulty assessment' };
  }
}

// narrateOutcome is now handled by narrate('outcome', ...)

/**
 * DM determines state changes from an outcome.
 * Now also returns worldFacts for structured world state.
 */
export async function determineStateChanges(
  outcome: string,
  action: string,
  diceRoll: DiceRollData,
  session: Session
): Promise<{
  hpChanges: Record<string, number>;
  inventoryChanges: Record<string, { add: string[]; remove: string[] }>;
  worldChanges: Record<string, unknown>;
  worldFacts: { key: string; description: string }[];
}> {
  const playerSummary = session.players
    .map(p => `${p.id}: ${p.name} (HP ${p.hp}/${p.maxHp}, items: ${p.inventory.join(', ') || 'none'})`)
    .join('\n');

  const prompt = `Action: "${action}"
Dice result: ${diceRoll.success ? 'SUCCESS' : 'FAILURE'} (rolled ${diceRoll.total} vs DC ${diceRoll.dc})
Outcome narration: "${outcome}"

Current party:
${playerSummary}

What state changes result from this? Respond as JSON:
{
  "hpChanges": { "player_id": delta_number },
  "inventoryChanges": { "player_id": { "add": ["items gained"], "remove": ["items lost"] } },
  "worldChanges": { "key": "value for any world state changes" },
  "worldFacts": [{ "key": "snake_case_key", "description": "Human-readable fact about the world state" }]
}

worldFacts should capture any lasting changes to the world (e.g. a bridge collapsing, a door being unlocked, an NPC being befriended). Use a dedup key so the same fact can be updated later.

Only include players/items that actually changed. HP changes are deltas (negative = damage, positive = healing). Be conservative — only change what the narration implies.`;

  try {
    return await generateJSON(prompt, {
      model: DM_MODEL,
      systemPrompt: DM_SYSTEM,
      maxTokens: 400,
    });
  } catch {
    return { hpChanges: {}, inventoryChanges: {}, worldChanges: {}, worldFacts: [] };
  }
}

// ─── Scene Lifecycle ───────────────────────────────────────────────

export async function shouldSceneEnd(
  session: Session
): Promise<{ shouldEnd: boolean; reason: string }> {
  const recentMessages = session.memory.short
    .slice(-15)
    .map(m => `[${m.type}] ${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `Scene: ${session.currentScene?.description}

Recent events:
${recentMessages}

Should this scene end? A scene should end when:
- A major action has been resolved (dice rolled, outcome narrated)
- The party has decided to move on
- A natural narrative break point has been reached
- The conversation is going in circles

Respond as JSON: { "shouldEnd": true/false, "reason": "brief explanation" }`;

  try {
    return await generateJSON(prompt, {
      model: DM_MODEL,
      systemPrompt: DM_SYSTEM,
      maxTokens: 150,
    });
  } catch {
    return { shouldEnd: false, reason: 'Unable to assess' };
  }
}

export async function compressScene(session: Session): Promise<string> {
  const messages = session.memory.short
    .map(m => `[${m.type}] ${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `Scene ${session.currentScene?.sceneNumber}: ${session.currentScene?.description}

Full transcript:
${messages}

Compress this scene into a 2-3 sentence summary. Include: what happened, what decisions were made, what changed (HP, inventory, world state), and what the outcome was. This will be used as long-term memory for future scenes.`;

  return generateText(prompt, {
    model: DM_MODEL,
    systemPrompt: 'You are a concise summarizer. Write clear, factual summaries.',
    maxTokens: 200,
  });
}

/**
 * Merge multiple SceneRecords into a single era paragraph.
 * Called when chronicle.recent overflows.
 */
export async function mergeEras(scenes: SceneRecord[], session: Session): Promise<string> {
  const sceneText = scenes
    .map(s => `Scene ${s.sceneNumber}: ${s.summary}`)
    .join('\n');

  const prompt = `These scenes are being archived into long-term campaign memory. Merge them into a single cohesive paragraph that preserves the key events, decisions, and consequences.

${sceneText}

Write one paragraph (3-5 sentences) that captures the arc of these scenes. Focus on what matters for future storytelling: major events, character decisions, world changes, and unresolved threads.`;

  return generateText(prompt, {
    model: DM_MODEL,
    systemPrompt: 'You are a concise campaign historian. Preserve key facts and narrative threads.',
    maxTokens: 200,
  });
}

// ─── Player AI ─────────────────────────────────────────────────────

/**
 * Build the inspect_player tool for a session.
 * Now includes relationship data and basic stats.
 */
function buildInspectPlayerTool(session: Session, requestingPlayerId: string): ToolDefinition {
  return {
    name: 'inspect_player',
    description: 'Look up your observations about another player — how they tend to behave, what patterns you\'ve noticed, and your relationship with them.',
    parameters: {
      player_name: { type: 'string', description: 'The name of the player to inspect' },
    },
    execute: (args: Record<string, string>) => {
      const name = args.player_name;
      const target = session.players.find(p => p.name.toLowerCase() === name?.toLowerCase());
      if (!target) return `No player named "${name}" in the party.`;

      const parts: string[] = [];

      // Basic stats
      parts.push(`${target.name} — ${target.role}, Level ${target.level}, HP ${target.hp}/${target.maxHp}`);
      if (target.inventory.length > 0) {
        parts.push(`Items: ${target.inventory.join(', ')}`);
      }

      // Therapist assessment
      const assessment = session.memory.playerNotes?.[target.id];
      if (assessment) {
        parts.push(`\nBehavioral notes: ${assessment}`);
      } else {
        parts.push(`\nYou haven't noticed any particular patterns about ${target.name} yet.`);
      }

      // Relationship with requester
      const rel = getRelationship(session.memory, requestingPlayerId, target.id);
      if (rel) {
        const sentimentLabel = ['hostile', 'wary', 'neutral', 'friendly', 'bonded'][rel.sentiment + 2] || 'neutral';
        parts.push(`\nYour relationship (${sentimentLabel}): ${rel.summary}`);
      }

      return parts.join('\n');
    },
  };
}

/**
 * Generate a player's internal thoughts (shown as thought bubble).
 */
export async function generatePlayerThought(
  player: Player,
  session: Session
): Promise<string> {
  const recentSpeech = session.memory.short
    .filter(m => m.type === 'speak' || m.type === 'dm_narration' || m.type === 'propose')
    .slice(-8)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  const myPrevThoughts = session.memory.short
    .filter(m => m.type === 'think' && m.playerId === player.id)
    .slice(-2)
    .map(m => m.content)
    .join('\n');

  const chronicle = formatChronicleForPlayer(session.memory);
  const worldFacts = formatWorldFacts(session.memory);
  const relationships = formatRelationshipsForPlayer(session.memory, player.id, session.players);

  const contextParts = [chronicle, worldFacts, relationships].filter(Boolean);
  const contextBlock = contextParts.length > 0
    ? `\n${contextParts.join('\n\n')}\n`
    : '';

  const prompt = `You are ${player.name}, a ${player.role}.
HP: ${player.hp}/${player.maxHp}. Inventory: ${player.inventory.join(', ') || 'nothing'}.
${contextBlock}
Scene: ${session.currentScene?.description}

${recentSpeech || '(silence)'}

${myPrevThoughts ? `Previous thoughts:\n${myPrevThoughts}\n` : ''}
What are you thinking? 2-3 sentences, first person.`;

  const tools = [buildInspectPlayerTool(session, player.id)];

  return generateWithTools(prompt, tools, {
    model: player.model,
    maxTokens: 200,
    temperature: 0.9,
  });
}

/**
 * Generate what a player says out loud (shown as speech bubble).
 */
export async function generatePlayerSpeech(
  player: Player,
  session: Session,
  currentThought: string
): Promise<string> {
  const recentSpeech = session.memory.short
    .filter(m => m.type === 'speak' || m.type === 'dm_narration' || m.type === 'propose')
    .slice(-8)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `You are ${player.name}, a ${player.role}.

Scene: ${session.currentScene?.description}

${recentSpeech || '(no one has spoken yet)'}

Your thoughts: "${currentThought}"

Speak to the group. 1-3 sentences.`;

  const tools = [buildInspectPlayerTool(session, player.id)];

  return generateWithTools(prompt, tools, {
    model: player.model,
    maxTokens: 150,
    temperature: 0.9,
  });
}

/**
 * Generate an AI player's vote on a proposal.
 * No personality or stats injected.
 */
export async function generatePlayerVote(
  player: Player,
  proposal: { action: string; playerName: string },
  session: Session
): Promise<{ vote: 'approve' | 'reject'; reasoning: string }> {
  const recentSpeech = session.memory.short
    .filter(m => m.type === 'speak')
    .slice(-5)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `You are ${player.name}, a ${player.role} in a collaborative RPG.
HP: ${player.hp}/${player.maxHp}

Scene: ${session.currentScene?.description}

Recent discussion:
${recentSpeech}

${proposal.playerName} proposes: "${proposal.action}"

Is this a fair and reasonable action given the current situation? Consider:
- Does this make sense given what we know?
- Is this within the party's capabilities?
- Are the risks acceptable?

Respond with APPROVE or REJECT on the first line, followed by a brief explanation (1 sentence).`;

  const response = await generateText(prompt, {
    model: player.model,
    maxTokens: 100,
    temperature: 0.7,
  });

  const firstLine = response.trim().split('\n')[0].toUpperCase();
  const vote: 'approve' | 'reject' = firstLine.includes('REJECT') ? 'reject' : 'approve';
  const reasoning = response.trim().split('\n').slice(1).join(' ').trim() || response.trim();

  return { vote, reasoning };
}
