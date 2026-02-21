import { Player, Scene, CouncilMessage, HistoryEntry } from '@/types';
import { generateText } from './client';

export async function generateAIReasoning(
  player: Player,
  scene: Scene,
  councilLog: CouncilMessage[],
  _recentHistory: HistoryEntry[]
): Promise<string> {
  const recentMessages = councilLog
    .slice(-10)
    .map((m) => `${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `You are ${player.name}, a ${player.personality}. Your role: ${player.role}.
Your stats: ${JSON.stringify(player.stats)}
Your inventory: ${player.inventory.join(', ') || 'nothing'}

Current scene:
${scene.description}

Recent council discussion:
${recentMessages || '(No discussion yet)'}

What are you thinking right now? Consider:
- What do you want to do?
- What concerns do you have?
- What do you think of others' ideas?

Write your internal reasoning (2-4 sentences). Be authentic to your character. Speak in first person.`;

  return generateText(prompt);
}

export async function generateAIMessage(
  player: Player,
  scene: Scene,
  councilLog: CouncilMessage[]
): Promise<string> {
  const recentMessages = councilLog
    .slice(-8)
    .map((m) => `${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `You are ${player.name}, a ${player.personality}. Your role: ${player.role}.
Stats: ${JSON.stringify(player.stats)}

Current scene: ${scene.description}

Recent discussion:
${recentMessages || '(No discussion yet)'}

Say something to the council. Stay in character. Keep it to 1-2 sentences. Be direct and conversational.`;

  return generateText(prompt);
}
