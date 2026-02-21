import {
  Session,
  Scene,
  GameMessage,
  DiceRollData,
  PlayerStats,
  Player,
  statModifier,
} from '@/types';
import { generateText, generateJSON } from './client';

const DM_SYSTEM = `You are the Dungeon Master for a collaborative tabletop RPG. You narrate scenes, resolve actions, and keep the story engaging. You are fair, creative, and responsive to player decisions. You never break character. Keep descriptions vivid but concise (2-4 sentences unless the moment calls for more).`;

const DM_MODEL = 'claude-sonnet-4-6'; // DM always uses the strongest model

// ─── Scene Generation ──────────────────────────────────────────────

export async function generateOpeningScene(session: Session): Promise<Scene> {
  const playerSummary = session.players
    .map(p => `- ${p.name} (${p.role}): STR ${p.stats.str}, DEX ${p.stats.dex}, CON ${p.stats.con}, INT ${p.stats.int}, WIS ${p.stats.wis}, CHA ${p.stats.cha}. Items: ${p.inventory.join(', ') || 'none'}`)
    .join('\n');

  const longMemory = session.memory.long.length > 0
    ? `\nPrevious events:\n${session.memory.long.join('\n')}`
    : '';

  const prompt = `Genre: ${session.genre}
Setting: ${session.setting}
${longMemory}

Players:
${playerSummary}

Generate a vivid opening scene. Set the stage: describe the environment, atmosphere, what the players see and hear, and hint at a challenge or opportunity. This should feel like the opening of an adventure — immersive and inviting deliberation among the party.

Write 3-5 sentences. Do not address the players directly. Narrate in third person.`;

  const description = await generateText(prompt, {
    model: DM_MODEL,
    systemPrompt: DM_SYSTEM,
    maxTokens: 600,
  });

  return {
    id: `scene_${Date.now()}`,
    description,
    timestamp: Date.now(),
    sceneNumber: (session.history.length || 0) + 1,
  };
}

export async function generateNextScene(
  session: Session,
  previousOutcome: string
): Promise<Scene> {
  const playerSummary = session.players
    .map(p => `- ${p.name} (${p.role}): HP ${p.hp}/${p.maxHp}. Items: ${p.inventory.join(', ') || 'none'}`)
    .join('\n');

  const longMemory = session.memory.long.length > 0
    ? `Campaign history:\n${session.memory.long.join('\n')}\n`
    : '';

  const prompt = `Genre: ${session.genre}
Setting: ${session.setting}

${longMemory}
Previous scene: ${session.currentScene?.description}

What just happened: ${previousOutcome}

Current party:
${playerSummary}

Generate the next scene. Build on what just happened. Describe what the party encounters next — a new environment, a consequence of their actions, a twist, or a new challenge. Keep the narrative flowing naturally.

Write 3-5 sentences. Narrate in third person.`;

  const description = await generateText(prompt, {
    model: DM_MODEL,
    systemPrompt: DM_SYSTEM,
    maxTokens: 600,
  });

  return {
    id: `scene_${Date.now()}`,
    description,
    timestamp: Date.now(),
    sceneNumber: (session.history.length || 0) + 1,
  };
}

// ─── Action Resolution ─────────────────────────────────────────────

interface DCResult {
  stat: keyof PlayerStats;
  dc: number;
  reasoning: string;
}

/**
 * DM determines the difficulty class and relevant stat for a proposed action.
 */
export async function determineDC(
  action: string,
  scene: Scene,
  player: Player
): Promise<DCResult> {
  const prompt = `Scene: ${scene.description}

Player "${player.name}" (${player.role}) wants to: "${action}"

Their stats: STR ${player.stats.str}, DEX ${player.stats.dex}, CON ${player.stats.con}, INT ${player.stats.int}, WIS ${player.stats.wis}, CHA ${player.stats.cha}

Determine:
1. Which stat is most relevant for this action? Pick one: str, dex, con, int, wis, cha
2. What is the Difficulty Class (DC)? Use standard D&D scaling:
   - 5 = Very Easy
   - 10 = Easy
   - 15 = Medium
   - 20 = Hard
   - 25 = Very Hard

Respond as JSON: { "stat": "str|dex|con|int|wis|cha", "dc": number, "reasoning": "brief explanation" }`;

  try {
    return await generateJSON<DCResult>(prompt, {
      model: DM_MODEL,
      systemPrompt: DM_SYSTEM,
      maxTokens: 200,
    });
  } catch {
    // Fallback: medium difficulty, pick the highest stat
    const stats = player.stats;
    const bestStat = (Object.entries(stats) as [keyof PlayerStats, number][])
      .sort((a, b) => b[1] - a[1])[0][0];
    return { stat: bestStat, dc: 13, reasoning: 'Default difficulty assessment' };
  }
}

/**
 * DM narrates the outcome of an action based on the dice roll.
 */
export async function narrateOutcome(
  action: string,
  diceRoll: DiceRollData,
  scene: Scene,
  player: Player,
  session: Session
): Promise<string> {
  const recentMessages = session.memory.short
    .filter(m => m.type === 'speak')
    .slice(-5)
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `Scene: ${scene.description}

Recent discussion:
${recentMessages || '(none)'}

${player.name} (${player.role}) attempted: "${action}"

Dice roll: ${diceRoll.roll} (d20) + ${diceRoll.modifier} (${diceRoll.stat.toUpperCase()} modifier) = ${diceRoll.total} vs DC ${diceRoll.dc}
Result: ${diceRoll.success ? 'SUCCESS' : 'FAILURE'}

Narrate what happens. Be vivid and dramatic. If they succeeded, describe the positive outcome. If they failed, describe what went wrong — but never kill a player on a single failed roll. Consider the margin of success/failure.

Write 2-4 sentences. Narrate in third person.`;

  return generateText(prompt, {
    model: DM_MODEL,
    systemPrompt: DM_SYSTEM,
    maxTokens: 400,
  });
}

/**
 * DM determines state changes from an outcome.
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
  "worldChanges": { "key": "value for any world state changes" }
}

Only include players/items that actually changed. HP changes are deltas (negative = damage, positive = healing). Be conservative — only change what the narration implies.`;

  try {
    return await generateJSON(prompt, {
      model: DM_MODEL,
      systemPrompt: DM_SYSTEM,
      maxTokens: 300,
    });
  } catch {
    return { hpChanges: {}, inventoryChanges: {}, worldChanges: {} };
  }
}

// ─── Scene Lifecycle ───────────────────────────────────────────────

/**
 * DM decides if the current scene should end based on what's happened.
 */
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

/**
 * Compress the current scene's transcript into a summary for long-term memory.
 */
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

// ─── Player AI ─────────────────────────────────────────────────────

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

  const longMemory = session.memory.long.length > 0
    ? `\nWhat I remember from before:\n${session.memory.long.slice(-3).join('\n')}`
    : '';

  const prompt = `You are ${player.name}, a ${player.role}.
Stats: STR ${player.stats.str}, DEX ${player.stats.dex}, CON ${player.stats.con}, INT ${player.stats.int}, WIS ${player.stats.wis}, CHA ${player.stats.cha}
HP: ${player.hp}/${player.maxHp}
Inventory: ${player.inventory.join(', ') || 'nothing'}
Personality: ${player.personality}
${longMemory}

Current scene: ${session.currentScene?.description}

What others have said:
${recentSpeech || '(silence)'}

${myPrevThoughts ? `My previous thoughts:\n${myPrevThoughts}\n` : ''}

What are you thinking? Consider:
- What do you notice about the situation?
- What are the risks and opportunities?
- What would you want to suggest or do?
- Do you agree or disagree with what others have said?

Write your internal thoughts in 2-3 sentences. First person. Be authentic to your character's personality and stats.`;

  return generateText(prompt, {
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
Personality: ${player.personality}

Current scene: ${session.currentScene?.description}

Discussion so far:
${recentSpeech || '(no one has spoken yet)'}

Your private thoughts: "${currentThought}"

Say something to the group. Stay in character. Be direct and conversational. You can:
- Suggest an action for the party
- React to what someone else said
- Ask a question
- Propose a specific plan

Keep it to 1-3 sentences. Speak naturally, as if at a table with friends.`;

  return generateText(prompt, {
    model: player.model,
    maxTokens: 150,
    temperature: 0.9,
  });
}

/**
 * Generate an AI player's vote on a proposal.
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

  const prompt = `You are ${player.name}, a ${player.role}.
Personality: ${player.personality}
Stats: STR ${player.stats.str}, DEX ${player.stats.dex}, CON ${player.stats.con}, INT ${player.stats.int}, WIS ${player.stats.wis}, CHA ${player.stats.cha}
HP: ${player.hp}/${player.maxHp}

Scene: ${session.currentScene?.description}

Recent discussion:
${recentSpeech}

${proposal.playerName} proposes: "${proposal.action}"

Is this a fair and reasonable action given the current situation? Consider:
- Does this make sense given what we know?
- Is this within the party's capabilities?
- Are the risks acceptable?

Respond with APPROVE or REJECT on the first line, followed by a brief in-character explanation (1 sentence).`;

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
