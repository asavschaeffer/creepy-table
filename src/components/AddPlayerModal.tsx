'use client';

import { useState } from 'react';
import { Player } from '@/types';
import PlayerCreator from './Setup/PlayerCreator';
import AIPlayerCreator from './Setup/AIPlayerCreator';
import { Button } from '@/components/ui/warcraftcn/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/warcraftcn/card';

interface AddPlayerModalProps {
  genre: string;
  setting: string;
  existingPlayers: { name: string; role: string }[];
  onAdd: (player: Player) => void;
  onClose: () => void;
}

export default function AddPlayerModal({
  genre,
  setting,
  existingPlayers,
  onAdd,
  onClose,
}: AddPlayerModalProps) {
  const [mode, setMode] = useState<'choose' | 'human' | 'ai'>('choose');

  const handleAdd = (player: Player) => {
    onAdd(player);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <Card className="relative w-full max-w-lg mx-4 shadow-2xl">
        {/* Header */}
        <CardHeader className="flex-row items-center justify-between px-5 py-3 pt-3">
          <CardTitle className="text-sm">Add Player</CardTitle>
          <Button variant="frame" className="text-sm px-2 py-0.5" onClick={onClose}>
            esc
          </Button>
        </CardHeader>

        {/* Body */}
        <CardContent className="max-h-[70vh] overflow-y-auto">
          {mode === 'choose' && (
            <div className="space-y-3">
              <p className="text-sm text-white/40 mb-4 font-[Cinzel]">What kind of player?</p>
              <Card data-size="sm" className="cursor-pointer hover:brightness-110 border-blue-500/20" onClick={() => setMode('human')}>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">👤</span>
                    <div>
                      <div className="text-sm font-semibold text-blue-300">Human Player</div>
                      <div className="text-xs text-white/30">A human participant at the table</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card data-size="sm" className="cursor-pointer hover:brightness-110 border-purple-500/20" onClick={() => setMode('ai')}>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">🤖</span>
                    <div>
                      <div className="text-sm font-semibold text-purple-300">AI Player</div>
                      <div className="text-xs text-white/30">An AI model with its own natural voice</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {mode === 'human' && (
            <PlayerCreator
              onAdd={handleAdd}
              onCancel={() => setMode('choose')}
            />
          )}

          {mode === 'ai' && (
            <AIPlayerCreator
              genre={genre}
              setting={setting}
              existingPlayers={existingPlayers}
              onAdd={handleAdd}
              onCancel={() => setMode('choose')}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
