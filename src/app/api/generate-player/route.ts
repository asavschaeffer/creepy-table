import { NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/client';

const STARTER_ITEMS = [
  'Torch', 'Map', 'Rope', 'Healing Salve', 'Key', 'Compass',
  'Notebook', 'Lockpick', 'Cloak', 'Lantern', 'Dagger', 'Signal Horn',
  'Shield', 'Spellbook', 'Herbs', 'Grappling Hook',
];

const PROFESSIONS = [
  'Scout', 'Warrior', 'Scholar', 'Healer', 'Merchant', 'Rogue',
  'Ranger', 'Bard', 'Alchemist', 'Knight', 'Sorcerer', 'Diplomat',
];

interface GeneratedCharacter {
  name: string;
  profession: string;
  inventory: string[];
}

export async function POST(request: Request) {
  const body = await request.json();
  const { model, genre, setting, existingPlayers = [] } = body as {
    model?: string;
    genre: string;
    setting: string;
    existingPlayers: { name: string; role: string }[];
  };

  const existingNames = existingPlayers.map((p) => p.name).join(', ') || 'none';

  const prompt = `You are generating a character sheet for a collaborative tabletop RPG.

Genre: ${genre}
Setting: ${setting}
Existing players (avoid similar names): ${existingNames}
Available professions: ${PROFESSIONS.join(', ')}
Available starter items: ${STARTER_ITEMS.join(', ')}

Create a unique character. The character should have:
- A name fitting the genre
- A profession from the list (or similar)
- 1-3 starter items from the list

{
  "name": "string",
  "profession": "string",
  "inventory": ["item1", "item2"]
}`;

  try {
    const parsed = await generateJSON<GeneratedCharacter>(prompt, { model });

    // Validate inventory
    const inventory = (parsed.inventory || [])
      .filter((item: string) => typeof item === 'string')
      .slice(0, 3);

    return NextResponse.json({
      name: parsed.name || 'Unknown',
      profession: parsed.profession || 'Adventurer',
      inventory,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Generation failed' },
      { status: 500 }
    );
  }
}
