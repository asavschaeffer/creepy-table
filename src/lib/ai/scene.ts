import { Scene, HistoryEntry } from '@/types';
import { generateText } from './client';

export async function generateNextScene(
  genre: string,
  setting: string,
  currentScene: Scene | null,
  approvedAction: string | null,
  _history: HistoryEntry[]
): Promise<{ description: string }> {
  let prompt: string;

  if (!currentScene) {
    // Generate initial scene
    prompt = `Genre: ${genre}
Setting: ${setting}

Generate an opening scene description for this scenario. Set the stage vividly in 2-3 sentences. Describe the environment, what the players see, and hint at the challenge or opportunity ahead. Be atmospheric and engaging.`;
  } else {
    prompt = `Genre: ${genre}
Previous scene: ${currentScene.description}
Action taken: ${approvedAction}

Generate the next scene description (2-3 sentences). Describe what happens as a result of the action and what the players now face. Be vivid and atmospheric.`;
  }

  const description = await generateText(prompt);
  return { description };
}
