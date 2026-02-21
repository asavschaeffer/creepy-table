import { Player, Proposal } from '@/types';
import { generateText } from './client';

export async function generateAIVote(
  player: Player,
  proposal: Proposal,
  reasoning: string
): Promise<{ vote: 'approve' | 'reject' | 'modify'; explanation: string }> {
  const prompt = `You are ${player.name}, a ${player.personality}. Role: ${player.role}.
Your stats: ${JSON.stringify(player.stats)}

Your current reasoning: "${reasoning}"

A proposal has been made: "${proposal.action}"

Based on your character and reasoning, do you:
- APPROVE (this aligns with your thinking)
- REJECT (this contradicts your values/concerns)
- MODIFY (you want to suggest a change)

Respond with EXACTLY one of: APPROVE, REJECT, or MODIFY on the first line, followed by a brief explanation (1 sentence).`;

  const response = await generateText(prompt);
  const firstLine = response.trim().split('\n')[0].toUpperCase();

  let vote: 'approve' | 'reject' | 'modify' = 'approve';
  if (firstLine.includes('REJECT')) vote = 'reject';
  else if (firstLine.includes('MODIFY')) vote = 'modify';

  return { vote, explanation: response };
}
