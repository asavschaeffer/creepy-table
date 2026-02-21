import { NextResponse } from 'next/server';
import { generateText, ModelProvider } from '@/lib/ai/client';

const STARTER_ITEMS = [
  'Torch', 'Map', 'Rope', 'Healing Salve', 'Key', 'Compass',
  'Notebook', 'Lockpick', 'Cloak', 'Lantern', 'Dagger', 'Signal Horn',
];

export async function POST(request: Request) {
  const body = await request.json();
  const { model, genre, setting, existingPlayers = [] } = body as {
    model: ModelProvider;
    genre: string;
    setting: string;
    existingPlayers: { name: string; role: string }[];
  };

  const existingNames = existingPlayers.map((p) => p.name).join(', ') || 'none';

  const prompt = `You are generating a character sheet for a collaborative tabletop RPG session.

Genre: ${genre}
Setting: ${setting}
Existing players (avoid similar names): ${existingNames}
Available starter items: ${STARTER_ITEMS.join(', ')}

Create a unique character fitting this genre and setting. Respond ONLY with valid JSON, no markdown, no explanation.

Requirements:
- name: a fitting character name (must be different from existing players)
- profession: a short role/job title fitting the genre (e.g. "Scout", "Merchant", "Engineer")
- stats: assign courage, wit, and patience each between 1-20, total must be approximately 35
- inventory: pick 1-3 items from the available starter items list

JSON format:
{
  "name": "string",
  "profession": "string",
  "stats": {
    "courage": number,
    "wit": number,
    "patience": number
  },
  "inventory": ["item1", "item2"]
}`;

  try {
    const raw = await generateText(prompt, model);

    // Extract JSON from the response
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON found in response');

    const parsed = JSON.parse(jsonMatch[0]);

    // Validate and clamp stats
    const stats = {
      courage: Math.min(20, Math.max(1, Math.round(parsed.stats?.courage ?? 10))),
      wit: Math.min(20, Math.max(1, Math.round(parsed.stats?.wit ?? 10))),
      patience: Math.min(20, Math.max(1, Math.round(parsed.stats?.patience ?? 10))),
    };

    // Validate inventory items
    const inventory = (parsed.inventory || [])
      .filter((item: string) => STARTER_ITEMS.includes(item))
      .slice(0, 3);

    return NextResponse.json({
      name: parsed.name || 'Unknown',
      profession: parsed.profession || 'Adventurer',
      stats,
      inventory,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Generation failed' },
      { status: 500 }
    );
  }
}
