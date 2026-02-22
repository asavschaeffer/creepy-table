import { Player, Session } from '@/types';
import { generateText } from './client';

/**
 * The player decides whether they want to respond to the current conversation.
 * Cheap/fast call (~20 tokens) using the player's own model.
 * Returns { respond: boolean, reason?: string }.
 */
export async function shouldPlayerRespond(
  player: Player,
  session: Session
): Promise<{ respond: boolean; reason?: string }> {
  const recentMessages = session.memory.short
    .filter(m => m.type === 'speak' || m.type === 'dm_narration' || m.type === 'propose' || m.type === 'scene_start')
    .slice(-6);

  if (recentMessages.length === 0) return { respond: true }; // Always respond to empty conversation

  const lastMessage = recentMessages[recentMessages.length - 1];

  // Always respond to scene starts (opening remarks)
  if (lastMessage.type === 'scene_start') return { respond: true };

  const recentTranscript = recentMessages
    .map(m => `${m.playerName}: ${m.content}`)
    .join('\n');

  const prompt = `You are ${player.name}, a ${player.role} in a collaborative RPG.

Current scene: ${session.currentScene?.description}

Recent conversation:
${recentTranscript}

The last message was from ${lastMessage.playerName}.

Do you want to respond? You SHOULD respond if:
- Someone asked you a question or addressed you
- You disagree with something said
- You have a new idea or proposal
- New important information was shared
- The conversation needs your input

You should STAY SILENT if:
- You agree and have nothing to add
- Someone else already said what you were thinking
- The conversation doesn't need your voice right now

Answer with just YES or NO on the first line, then optionally one short reason.`;

  try {
    const response = await generateText(prompt, {
      model: player.model,
      maxTokens: 30,
      temperature: 0.7,
    });

    const lines = response.trim().split('\n');
    const firstLine = lines[0].toUpperCase();
    const respond = firstLine.includes('YES');
    const reason = lines.slice(1).join(' ').trim() || undefined;

    return { respond, reason };
  } catch {
    // On error, default to responding (safer for game flow)
    return { respond: true };
  }
}
