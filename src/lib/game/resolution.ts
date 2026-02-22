import {
  Session,
  DiceRollData,
  GameMessage,
} from '@/types';
import { determineDC, narrateOutcome, determineStateChanges } from '@/lib/ai/dm';
import { broadcastSSE } from './state';
import { upsertWorldFact } from './memory';

// ─── Dice Rolling ──────────────────────────────────────────────────

/**
 * Roll a d20. Pure randomness, no tricks.
 */
export function rollD20(): number {
  return Math.floor(Math.random() * 20) + 1;
}

// ─── Full Resolution ───────────────────────────────────────────────

/**
 * Resolve an approved action through the full pipeline:
 * 1. DM determines DC
 * 2. Dice is rolled (flat d20, no modifiers)
 * 3. DM narrates outcome
 * 4. State changes are applied
 */
export async function resolveAction(
  session: Session,
  action: string,
  actingPlayerId: string
): Promise<{
  diceRoll: DiceRollData;
  outcome: string;
  stateChanges: {
    hpChanges: Record<string, number>;
    inventoryChanges: Record<string, { add: string[]; remove: string[] }>;
    worldChanges: Record<string, unknown>;
  };
}> {
  const player = session.players.find(p => p.id === actingPlayerId);
  if (!player) throw new Error(`Player ${actingPlayerId} not found`);
  if (!session.currentScene) throw new Error('No active scene');

  // Step 1: DM determines difficulty
  const { dc, reasoning: dcReasoning } = await determineDC(
    action,
    session.currentScene,
    player
  );

  // Broadcast DC determination
  broadcastSSE(session.id, 'message', createMessage(
    'dm_narration',
    `The DM assesses the challenge... (DC ${dc})`,
    { dcReasoning }
  ));

  // Step 2: Roll the dice (flat d20)
  const roll = rollD20();
  const total = roll;
  const success = total >= dc;

  const diceRoll: DiceRollData = {
    kind: 'dice_roll',
    dc,
    roll,
    total,
    success,
  };

  // Broadcast dice roll
  const diceMessage = createMessage(
    'dice_roll',
    `${player.name} rolls: ${roll} (d20) = ${total} vs DC ${dc} — ${success ? 'SUCCESS!' : 'FAILURE!'}`,
    diceRoll
  );
  broadcastSSE(session.id, 'dice_roll', diceMessage);

  // Step 3: DM narrates the outcome
  const outcome = await narrateOutcome(
    action,
    diceRoll,
    session.currentScene,
    player,
    session
  );

  // Broadcast narration
  broadcastSSE(session.id, 'message', createMessage('dm_narration', outcome));

  // Step 4: Determine and apply state changes
  const stateChanges = await determineStateChanges(
    outcome,
    action,
    diceRoll,
    session
  );

  // Apply HP changes
  for (const [pid, delta] of Object.entries(stateChanges.hpChanges)) {
    const p = session.players.find(pl => pl.id === pid);
    if (p) {
      p.hp = Math.max(0, Math.min(p.maxHp, p.hp + delta));
    }
  }

  // Apply inventory changes
  for (const [pid, changes] of Object.entries(stateChanges.inventoryChanges)) {
    const p = session.players.find(pl => pl.id === pid);
    if (p) {
      if (changes.add) p.inventory.push(...changes.add);
      if (changes.remove) {
        p.inventory = p.inventory.filter(item => !changes.remove.includes(item));
      }
    }
  }

  // Apply world changes (legacy)
  if (stateChanges.worldChanges) {
    session.world = { ...session.world, ...stateChanges.worldChanges };
  }

  // Upsert structured world facts
  const sceneNumber = session.currentScene?.sceneNumber || 0;
  if (stateChanges.worldFacts) {
    for (const fact of stateChanges.worldFacts) {
      upsertWorldFact(session.memory, {
        key: fact.key,
        description: fact.description,
        sceneNumber,
      });
    }
  }

  return { diceRoll, outcome, stateChanges };
}

// ─── Helpers ───────────────────────────────────────────────────────

function createMessage(
  type: GameMessage['type'],
  content: string,
  metadata?: unknown
): Partial<GameMessage> {
  return {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    playerId: null,
    playerName: 'DM',
    content,
    metadata: metadata as GameMessage['metadata'],
    timestamp: Date.now(),
  };
}
