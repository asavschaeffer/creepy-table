'use client';

import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Player, DEFAULT_OCEAN, AVAILABLE_MODELS } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/warcraftcn/button';
import { Card, CardContent } from '@/components/ui/warcraftcn/card';
import { Input } from '@/components/ui/warcraftcn/input';
import { Skeleton } from '@/components/ui/warcraftcn/skeleton';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/warcraftcn/dropdown-menu';

const PROFESSIONS = [
  'Scout', 'Warrior', 'Scholar', 'Healer', 'Rogue', 'Ranger',
  'Bard', 'Alchemist', 'Knight', 'Sorcerer', 'Diplomat', 'Merchant',
];

const STARTER_ITEMS = [
  'Torch', 'Map', 'Rope', 'Healing Salve', 'Key', 'Compass',
  'Notebook', 'Lockpick', 'Cloak', 'Lantern', 'Dagger', 'Signal Horn',
  'Shield', 'Spellbook', 'Herbs', 'Grappling Hook',
];

interface GeneratedSheet {
  name: string;
  profession: string;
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
  const [model, setModel] = useState(AVAILABLE_MODELS[0].id);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<GeneratedSheet | null>(null);

  // Editable sheet state
  const [editName, setEditName] = useState('');
  const [editProfession, setEditProfession] = useState('');
  const [professionDropdown, setProfessionDropdown] = useState('');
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

  const handleAdd = () => {
    if (!editName.trim() || !editProfession.trim()) return;

    const player: Player = {
      id: uuidv4(),
      name: editName.trim(),
      type: 'ai',
      model,
      role: editProfession.trim(),
      inventory: editItems,
      hp: 10,
      maxHp: 10,
      level: 1,
      ocean: { ...DEFAULT_OCEAN },
      actionsObserved: 0,
    };

    onAdd(player);
  };

  return (
    <Card data-size="sm" className="border-purple-500/20">
      <CardContent className="space-y-4 pt-4">
        <h3 className="text-sm font-semibold font-[Cinzel] text-purple-300">New AI Player</h3>

        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-[Cinzel] text-white/40">AI Model</label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="frame" className="w-full text-sm text-left justify-start" disabled={generating}>
                  {AVAILABLE_MODELS.find(m => m.id === model)?.label || model}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {AVAILABLE_MODELS.map((m) => (
                  <DropdownMenuItem key={m.id} onClick={() => setModel(m.id)}>{m.label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button variant="frame" className="text-sm whitespace-nowrap" disabled={generating} onClick={handleGenerate}>
            {generating ? (
              <span className="flex items-center gap-2">
                <Skeleton faction="human" variant="circular" className="h-3 w-3" />
                Generating...
              </span>
            ) : sheet ? 'Regenerate' : 'Generate Sheet'}
          </Button>
        </div>

        {error && (
          <Card data-size="sm" className="border-red-500/30 bg-red-900/20">
            <CardContent className="text-sm text-red-300 py-2">{error}</CardContent>
          </Card>
        )}

        {sheet && (
          <div className="space-y-3 border-t border-white/10 pt-3">
            <p className="text-xs text-white/40">Review and edit the generated sheet:</p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-[Cinzel] text-white/40">Name</label>
                <Input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-[Cinzel] text-white/40">Profession</label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="frame" className="w-full text-sm text-left justify-start">{professionDropdown || 'Select...'}</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {PROFESSIONS.map((p) => (
                      <DropdownMenuItem key={p} onClick={() => { setProfessionDropdown(p); if (p !== 'Custom') setEditProfession(p); }}>{p}</DropdownMenuItem>
                    ))}
                    <DropdownMenuItem onClick={() => setProfessionDropdown('Custom')}>Custom...</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                {professionDropdown === 'Custom' && (
                  <Input
                    type="text"
                    value={editProfession}
                    onChange={(e) => setEditProfession(e.target.value)}
                    placeholder="Enter custom profession"
                    className="mt-1.5 w-full text-sm text-white"
                  />
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-[Cinzel] text-white/40">Starter Items</label>
                <span className="text-xs text-white/40">{editItems.length}/3 selected</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {STARTER_ITEMS.map((item) => {
                  const checked = editItems.includes(item);
                  const disabled = !checked && editItems.length >= 3;
                  return (
                    <Button
                      key={item}
                      variant={checked ? undefined : "frame"}
                      className={cn(
                        "text-xs text-left",
                        checked && "text-purple-200",
                        disabled && "opacity-30 cursor-not-allowed"
                      )}
                      disabled={disabled}
                      onClick={() => toggleItem(item)}
                    >
                      {checked ? '+ ' : ''}{item}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <Button variant="frame" className="flex-1 text-sm" onClick={onCancel}>
            Cancel
          </Button>
          {sheet && (
            <Button
              className="flex-1 text-sm"
              disabled={!editName.trim() || !editProfession.trim()}
              onClick={handleAdd}
            >
              Add AI Player
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
