'use client';

import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Player } from '@/types';
import { AVAILABLE_MODELS, ModelProvider } from '@/lib/ai/client';

const PROFESSIONS = [
  'Scout', 'Merchant', 'Warrior', 'Scholar', 'Healer', 'Rogue',
  'Diplomat', 'Engineer', 'Mystic', 'Hunter', 'Sailor', 'Priest',
];

const STARTER_ITEMS = [
  'Torch', 'Map', 'Rope', 'Healing Salve', 'Key', 'Compass',
  'Notebook', 'Lockpick', 'Cloak', 'Lantern', 'Dagger', 'Signal Horn',
];

interface GeneratedSheet {
  name: string;
  profession: string;
  stats: { courage: number; wit: number; patience: number };
  inventory: string[];
}

interface Props {
  genre: string;
  setting: string;
  existingPlayers: { name: string; role: string }[];
  onAdd: (player: Player) => void;
  onCancel: () => void;
}

export default function AIPlayerCreator({ genre, setting, existingPlayers, onAdd, onCancel }: Props) {
  const [model, setModel] = useState<ModelProvider>('claude');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<GeneratedSheet | null>(null);

  // Editable sheet state
  const [editName, setEditName] = useState('');
  const [editProfession, setEditProfession] = useState('');
  const [professionDropdown, setProfessionDropdown] = useState('');
  const [editStats, setEditStats] = useState({ courage: 10, wit: 10, patience: 10 });
  const [editItems, setEditItems] = useState<string[]>([]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await fetch('/api/generate-player', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, genre, setting, existingPlayers }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Generation failed');
      }

      const data: GeneratedSheet = await res.json();
      setSheet(data);
      setEditName(data.name);
      const matched = PROFESSIONS.find(
        (p) => p.toLowerCase() === data.profession.toLowerCase()
      );
      if (matched) {
        setProfessionDropdown(matched);
        setEditProfession(matched);
      } else {
        setProfessionDropdown('Custom');
        setEditProfession(data.profession);
      }
      setEditStats(data.stats);
      setEditItems(data.inventory);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setGenerating(false);
    }
  };

  const toggleItem = (item: string) => {
    if (editItems.includes(item)) {
      setEditItems(editItems.filter((i) => i !== item));
    } else if (editItems.length < 3) {
      setEditItems([...editItems, item]);
    }
  };

  const setStat = (stat: keyof typeof editStats, value: number) => {
    setEditStats({ ...editStats, [stat]: Math.min(20, Math.max(1, value)) });
  };

  const handleAdd = () => {
    if (!editName.trim() || !editProfession.trim()) return;

    const player: Player = {
      id: uuidv4(),
      name: editName.trim(),
      type: 'ai',
      model,
      role: editProfession.trim(),
      stats: editStats,
      inventory: editItems,
      personality: `A ${editProfession.toLowerCase()} with a unique perspective shaped by the ${genre} world.`,
      currentReasoning: '',
      isOnline: true,
    };

    onAdd(player);
  };

  const statTotal = editStats.courage + editStats.wit + editStats.patience;

  return (
    <div className="space-y-4 rounded-lg border border-purple-500/30 bg-purple-950/20 p-4">
      <h3 className="text-sm font-semibold text-purple-300">🤖 New AI Player</h3>

      <div className="flex gap-3 items-end">
        <div className="flex-1">
          <label className="mb-1 block text-xs text-white/40">AI Model</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value as ModelProvider)}
            disabled={generating}
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-purple-500/40 disabled:opacity-50"
          >
            {AVAILABLE_MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </div>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="rounded-lg bg-purple-600/30 px-4 py-2 text-sm font-medium text-purple-300 hover:bg-purple-600/40 disabled:opacity-50 border border-purple-500/30 whitespace-nowrap"
        >
          {generating ? (
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" />
              Generating…
            </span>
          ) : sheet ? 'Regenerate' : 'Generate Sheet'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-900/30 border border-red-500/30 px-3 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      {sheet && (
        <div className="space-y-3 border-t border-white/10 pt-3">
          <p className="text-xs text-white/40">Review and edit the generated sheet:</p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-white/40">Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-purple-500/40"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/40">Profession</label>
              <select
                value={professionDropdown}
                onChange={(e) => {
                  setProfessionDropdown(e.target.value);
                  if (e.target.value !== 'Custom') setEditProfession(e.target.value);
                }}
                className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-purple-500/40"
              >
                {PROFESSIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
                <option value="Custom">Custom…</option>
              </select>
              {professionDropdown === 'Custom' && (
                <input
                  type="text"
                  value={editProfession}
                  onChange={(e) => setEditProfession(e.target.value)}
                  placeholder="Enter custom profession"
                  className="mt-1.5 w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:ring-1 focus:ring-purple-500/40"
                />
              )}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs text-white/40">Stats (1–20 each)</label>
              <span className={`text-xs font-mono ${statTotal === 35 ? 'text-green-400' : 'text-white/40'}`}>
                Total: {statTotal} / ~35
              </span>
            </div>
            <div className="space-y-2">
              {(['courage', 'wit', 'patience'] as const).map((stat) => (
                <div key={stat} className="flex items-center gap-3">
                  <span className="w-16 text-xs capitalize text-white/60">{stat}</span>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={editStats[stat]}
                    onChange={(e) => setStat(stat, parseInt(e.target.value))}
                    className="flex-1 accent-purple-500"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={editStats[stat]}
                    onChange={(e) => setStat(stat, parseInt(e.target.value) || 1)}
                    className="w-12 rounded bg-white/5 px-2 py-1 text-center text-sm text-white outline-none focus:ring-1 focus:ring-purple-500/40"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs text-white/40">Starter Items</label>
              <span className="text-xs text-white/40">{editItems.length}/3 selected</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {STARTER_ITEMS.map((item) => {
                const checked = editItems.includes(item);
                const disabled = !checked && editItems.length >= 3;
                return (
                  <button
                    key={item}
                    onClick={() => toggleItem(item)}
                    disabled={disabled}
                    className={`rounded-lg px-2 py-1.5 text-xs transition-colors text-left ${
                      checked
                        ? 'bg-purple-600/40 text-purple-200 border border-purple-500/50'
                        : disabled
                        ? 'bg-white/3 text-white/20 cursor-not-allowed border border-white/5'
                        : 'bg-white/5 text-white/50 hover:bg-white/10 border border-white/10'
                    }`}
                  >
                    {checked ? '✓ ' : ''}{item}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 rounded-lg bg-white/5 py-2 text-sm text-white/50 hover:bg-white/10"
        >
          Cancel
        </button>
        {sheet && (
          <button
            onClick={handleAdd}
            disabled={!editName.trim() || !editProfession.trim()}
            className="flex-1 rounded-lg bg-purple-600/30 py-2 text-sm font-medium text-purple-300 hover:bg-purple-600/40 disabled:opacity-30 disabled:cursor-not-allowed border border-purple-500/30"
          >
            Add AI Player
          </button>
        )}
      </div>
    </div>
  );
}
