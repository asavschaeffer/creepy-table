'use client';

import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Player, PlayerStats, DEFAULT_STATS, DEFAULT_OCEAN } from '@/types';

interface Props {
  onAdd: (player: Player) => void;
  onCancel: () => void;
}

const PROFESSIONS = [
  'Scout', 'Warrior', 'Scholar', 'Healer', 'Rogue', 'Ranger',
  'Bard', 'Alchemist', 'Knight', 'Sorcerer', 'Diplomat', 'Merchant',
];

const STARTER_ITEMS = [
  'Torch', 'Map', 'Rope', 'Healing Salve', 'Key', 'Compass',
  'Notebook', 'Lockpick', 'Cloak', 'Lantern', 'Dagger', 'Signal Horn',
  'Shield', 'Spellbook', 'Herbs', 'Grappling Hook',
];

const STAT_LABELS: Record<keyof PlayerStats, string> = {
  str: 'STR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'WIS', cha: 'CHA',
};

export default function PlayerCreator({ onAdd, onCancel }: Props) {
  const [name, setName] = useState('');
  const [profession, setProfession] = useState(PROFESSIONS[0]);
  const [stats, setStats] = useState<PlayerStats>({ ...DEFAULT_STATS });
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  const toggleItem = (item: string) => {
    if (selectedItems.includes(item)) {
      setSelectedItems(selectedItems.filter((i) => i !== item));
    } else if (selectedItems.length < 3) {
      setSelectedItems([...selectedItems, item]);
    }
  };

  const setStat = (stat: keyof PlayerStats, value: number) => {
    setStats({ ...stats, [stat]: Math.min(20, Math.max(3, value)) });
  };

  const handleAdd = () => {
    if (!name.trim()) return;

    const conMod = Math.floor((stats.con - 10) / 2);
    const hp = 10 + conMod;

    const player: Player = {
      id: uuidv4(),
      name: name.trim(),
      type: 'human',
      role: profession.trim(),
      stats,
      inventory: selectedItems,
      personality: `A ${profession.toLowerCase()} who is thoughtful and strategic`,
      hp,
      maxHp: hp,
      level: 1,
      ocean: { ...DEFAULT_OCEAN },
      actionsObserved: 0,
    };

    onAdd(player);
  };

  const statTotal = Object.values(stats).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4 rounded-lg border border-blue-500/30 bg-blue-950/20 p-4">
      <h3 className="text-sm font-semibold text-blue-300">New Human Player</h3>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-white/40">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Character name"
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:ring-1 focus:ring-blue-500/40"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-white/40">Profession</label>
          <select
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-blue-500/40"
          >
            {PROFESSIONS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs text-white/40">Stats (3-20 each)</label>
          <span className={`text-xs font-mono ${
            statTotal >= 68 && statTotal <= 76 ? 'text-green-400'
            : statTotal > 80 ? 'text-red-400'
            : 'text-white/40'
          }`}>
            Total: {statTotal} / ~72
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(STAT_LABELS) as (keyof PlayerStats)[]).map((stat) => (
            <div key={stat} className="flex items-center gap-2">
              <span className="w-8 text-xs font-bold text-white/50">{STAT_LABELS[stat]}</span>
              <input
                type="range"
                min={3}
                max={20}
                value={stats[stat]}
                onChange={(e) => setStat(stat, parseInt(e.target.value))}
                className="flex-1 accent-blue-500"
              />
              <input
                type="number"
                min={3}
                max={20}
                value={stats[stat]}
                onChange={(e) => setStat(stat, parseInt(e.target.value) || 10)}
                className="w-11 rounded bg-white/5 px-1.5 py-1 text-center text-sm text-white outline-none focus:ring-1 focus:ring-blue-500/40"
              />
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs text-white/40">Starter Items</label>
          <span className="text-xs text-white/40">{selectedItems.length}/3 selected</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {STARTER_ITEMS.map((item) => {
            const checked = selectedItems.includes(item);
            const disabled = !checked && selectedItems.length >= 3;
            return (
              <button
                key={item}
                onClick={() => toggleItem(item)}
                disabled={disabled}
                className={`rounded-lg px-2 py-1.5 text-xs transition-colors text-left ${
                  checked
                    ? 'bg-blue-600/40 text-blue-200 border border-blue-500/50'
                    : disabled
                    ? 'bg-white/3 text-white/20 cursor-not-allowed border border-white/5'
                    : 'bg-white/5 text-white/50 hover:bg-white/10 border border-white/10'
                }`}
              >
                {checked ? '+ ' : ''}{item}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 rounded-lg bg-white/5 py-2 text-sm text-white/50 hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          onClick={handleAdd}
          disabled={!name.trim()}
          className="flex-1 rounded-lg bg-blue-600/30 py-2 text-sm font-medium text-blue-300 hover:bg-blue-600/40 disabled:opacity-30 disabled:cursor-not-allowed border border-blue-500/30"
        >
          Add Player
        </button>
      </div>
    </div>
  );
}
