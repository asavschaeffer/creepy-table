'use client';

import { Player } from '@/types';

interface Props {
  player: Player;
  isSelected: boolean;
  onClick: () => void;
  voteStatus?: 'approve' | 'reject' | 'pending' | 'modify';
}

export default function PlayerCard({ player, isSelected, onClick, voteStatus }: Props) {
  const typeColors = {
    human: 'border-blue-500/50 bg-blue-500/10',
    ai: 'border-purple-500/50 bg-purple-500/10',
  };

  const voteIcons: Record<string, string> = {
    approve: '✓',
    reject: '✗',
    modify: '~',
    pending: '?',
  };

  const voteColors: Record<string, string> = {
    approve: 'text-green-400',
    reject: 'text-red-400',
    modify: 'text-yellow-400',
    pending: 'text-white/30',
  };

  return (
    <button
      onClick={onClick}
      className={`group relative flex flex-col items-center gap-2 rounded-xl border p-4 transition-all hover:scale-105 ${
        typeColors[player.type]
      } ${isSelected ? 'ring-2 ring-white/50 scale-105' : ''}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-2xl">
        {player.type === 'human' ? '👤' : '🤖'}
      </div>
      <div className="text-center">
        <div className="font-semibold text-white text-sm">{player.name}</div>
        <div className="text-xs text-white/50">{player.type === 'human' ? 'Human' : 'AI'}</div>
        <div className="text-xs text-white/40">{player.role}</div>
      </div>

      {voteStatus && (
        <div className={`absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/80 text-sm font-bold ${voteColors[voteStatus]}`}>
          {voteIcons[voteStatus]}
        </div>
      )}
    </button>
  );
}
