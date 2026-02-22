'use client';

import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Player, DEFAULT_OCEAN } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/warcraftcn/button';
import { Card, CardContent } from '@/components/ui/warcraftcn/card';
import { Input } from '@/components/ui/warcraftcn/input';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/warcraftcn/dropdown-menu';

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

export default function PlayerCreator({ onAdd, onCancel }: Props) {
  const [name, setName] = useState('');
  const [profession, setProfession] = useState(PROFESSIONS[0]);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  const toggleItem = (item: string) => {
    if (selectedItems.includes(item)) {
      setSelectedItems(selectedItems.filter((i) => i !== item));
    } else if (selectedItems.length < 3) {
      setSelectedItems([...selectedItems, item]);
    }
  };

  const handleAdd = () => {
    if (!name.trim()) return;

    const player: Player = {
      id: uuidv4(),
      name: name.trim(),
      type: 'human',
      role: profession.trim(),
      inventory: selectedItems,
      hp: 10,
      maxHp: 10,
      level: 1,
      ocean: { ...DEFAULT_OCEAN },
      actionsObserved: 0,
    };

    onAdd(player);
  };

  return (
    <Card data-size="sm" className="border-blue-500/20">
      <CardContent className="space-y-4 pt-4">
        <h3 className="text-sm font-semibold font-[Cinzel] text-blue-300">New Human Player</h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-white/40 font-[Cinzel]">Name</label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Character name"
              className="w-full text-sm text-white placeholder-white/30"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-white/40 font-[Cinzel]">Profession</label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="frame" className="w-full text-sm text-left justify-start">{profession}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {PROFESSIONS.map((p) => (
                  <DropdownMenuItem key={p} onClick={() => setProfession(p)}>{p}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-xs text-white/40 font-[Cinzel]">Starter Items</label>
            <span className="text-xs text-white/40">{selectedItems.length}/3 selected</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STARTER_ITEMS.map((item) => {
              const checked = selectedItems.includes(item);
              const disabled = !checked && selectedItems.length >= 3;
              return (
                <Button
                  key={item}
                  variant={checked ? undefined : "frame"}
                  className={cn(
                    "text-xs text-left",
                    checked && "text-blue-200",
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

        <div className="flex gap-2">
          <Button variant="frame" className="flex-1 text-sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button className="flex-1 text-sm" disabled={!name.trim()} onClick={handleAdd}>
            Add Player
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
