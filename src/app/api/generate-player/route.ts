import { NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/client';
import { PlayerStats, DEFAULT_STATS } from '@/types';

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
  personality: string;
  stats: PlayerStats;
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
- A short personality description (2 sentences: their temperament and what drives them)
- D&D-style stats (str, dex, con, int, wis, cha), each 6-18, total ~72
- 1-3 starter items from the list

{
  "name": "string",
  "profession": "string",
  "personality": "string (2 sentences)",
  "stats": { "str": 10, "dex": 10, "con": 10, "int": 10, "wis": 10, "cha": 10 },
  "inventory": ["item1", "item2"]
}`;

  try {
    const parsed = await generateJSON<GeneratedCharacter>(prompt, { model });

    // Validate and clamp stats
    const stats: PlayerStats = { ...DEFAULT_STATS };
    for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const) {
      const val = parsed.stats?.[key];
      if (typeof val === 'number') {
        stats[key] = Math.min(20, Math.max(3, Math.round(val)));
      }
    }

    // Validate inventory
    const inventory = (parsed.inventory || [])
      .filter((item: string) => typeof item === 'string')
      .slice(0, 3);

    // Calculate HP from constitution
    const conMod = Math.floor((stats.con - 10) / 2);
    const hp = 10 + conMod; // Level 1 base HP

    return NextResponse.json({
      name: parsed.name || 'Unknown',
      profession: parsed.profession || 'Adventurer',
      personality: parsed.personality || 'A quiet soul with hidden depths.',
      stats,
      inventory,
      hp,
      maxHp: hp,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Generation failed' },
      { status: 500 }
    );
  }
}
