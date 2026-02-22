'use client';

import { useState } from 'react';
import { Player } from '@/types';
import PlayerCreator from './Setup/PlayerCreator';
import AIPlayerCreator from './Setup/AIPlayerCreator';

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
      <div className="relative w-full max-w-lg mx-4 rounded-xl border border-white/10 bg-gray-900/95 backdrop-blur-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
          <h2 className="text-sm font-semibold text-white">Add Player</h2>
          <button
            onClick={onClose}
            className="text-white/30 hover:text-white/60 text-sm px-1"
          >
            esc
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[70vh] overflow-y-auto">
          {mode === 'choose' && (
            <div className="space-y-3">
              <p className="text-sm text-white/40 mb-4">What kind of player?</p>
              <button
                onClick={() => setMode('human')}
                className="w-full rounded-lg border border-blue-500/30 bg-blue-950/20 hover:bg-blue-950/40 p-4 text-left transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">👤</span>
                  <div>
                    <div className="text-sm font-semibold text-blue-300 group-hover:text-blue-200">Human Player</div>
                    <div className="text-xs text-white/30">A human participant at the table</div>
                  </div>
                </div>
              </button>
              <button
                onClick={() => setMode('ai')}
                className="w-full rounded-lg border border-purple-500/30 bg-purple-950/20 hover:bg-purple-950/40 p-4 text-left transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🤖</span>
                  <div>
                    <div className="text-sm font-semibold text-purple-300 group-hover:text-purple-200">AI Player</div>
                    <div className="text-xs text-white/30">An AI model with its own natural voice</div>
                  </div>
                </div>
              </button>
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
        </div>
      </div>
    </div>
  );
}
