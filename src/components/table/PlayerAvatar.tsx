'use client';

import { Player, GameMessage, DeliberationState } from '@/types';
import { useState } from 'react';
import SpeechBubble from './SpeechBubble';

interface PlayerAvatarProps {
  player: Player;
  position: { x: number; y: number };
  isActive: boolean;
  currentStep: DeliberationState['currentStep'];
  latestThought: GameMessage | null;
  latestSpeech: GameMessage | null;
  latestVote: GameMessage | null;
  voteStatus?: 'approve' | 'reject' | 'pending';
  onClick: () => void;
}

const ROLE_EMOJIS: Record<string, string> = {
  scout: '🏹', warrior: '⚔️', scholar: '📚', healer: '💚',
  merchant: '💰', rogue: '🗡️', ranger: '🌲', bard: '🎵',
  alchemist: '⚗️', knight: '🛡️', sorcerer: '✨', diplomat: '🤝',
};

function getEmoji(role: string): string {
  const key = role.toLowerCase();
  return ROLE_EMOJIS[key] || '🎭';
}

function getBubblePosition(x: number, y: number): 'top' | 'bottom' | 'left' | 'right' {
  // Position bubble away from center of table
  if (y < 35) return 'top';
  if (y > 65) return 'bottom';
  if (x < 35) return 'left';
  return 'right';
}

export default function PlayerAvatar({
  player,
  position,
  isActive,
  currentStep,
  latestThought,
  latestSpeech,
  latestVote,
  voteStatus,
  onClick,
}: PlayerAvatarProps) {
  const [showPopover, setShowPopover] = useState(false);
  const bubblePos = getBubblePosition(position.x, position.y);

  const isThinking = isActive && currentStep === 'thinking';
  const isSpeaking = isActive && currentStep === 'speaking';

  return (
    <div
      className="absolute flex flex-col items-center"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: isActive ? 20 : 10,
      }}
    >
      {/* Thought bubble */}
      {latestThought && (
        <SpeechBubble
          content={latestThought.content}
          playerName={player.name}
          position={bubblePos}
          variant="thought"
        />
      )}

      {/* Speech bubble */}
      {latestSpeech && !latestVote && (
        <SpeechBubble
          content={latestSpeech.content}
          playerName={player.name}
          position={bubblePos === 'top' ? 'left' : bubblePos === 'bottom' ? 'right' : bubblePos}
          variant="speech"
        />
      )}

      {/* Vote bubble */}
      {latestVote && (
        <SpeechBubble
          content={latestVote.content}
          playerName={player.name}
          position={bubblePos}
          variant="vote"
        />
      )}

      {/* Avatar circle */}
      <button
        onClick={() => {
          setShowPopover(!showPopover);
          onClick();
        }}
        className={`
          relative w-14 h-14 rounded-full flex items-center justify-center text-2xl
          transition-all duration-300 cursor-pointer select-none
          ${isActive
            ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-gray-900 scale-110'
            : 'hover:scale-105'
          }
          ${player.type === 'ai'
            ? 'bg-gradient-to-br from-purple-600/80 to-indigo-700/80'
            : 'bg-gradient-to-br from-blue-500/80 to-cyan-600/80'
          }
          backdrop-blur-sm border border-white/20 shadow-lg shadow-black/30
        `}
      >
        <span>{getEmoji(player.role)}</span>

        {/* Activity indicator */}
        {isThinking && (
          <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-yellow-400 flex items-center justify-center animate-pulse">
            <span className="text-[10px]">💭</span>
          </div>
        )}
        {isSpeaking && (
          <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-green-400 flex items-center justify-center animate-pulse">
            <span className="text-[10px]">💬</span>
          </div>
        )}

        {/* Vote badge */}
        {voteStatus && voteStatus !== 'pending' && (
          <div className={`
            absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold
            ${voteStatus === 'approve' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}
          `}>
            {voteStatus === 'approve' ? '✓' : '✗'}
          </div>
        )}

        {/* HP bar */}
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-gray-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              player.hp / player.maxHp > 0.5 ? 'bg-green-400'
              : player.hp / player.maxHp > 0.25 ? 'bg-yellow-400'
              : 'bg-red-400'
            }`}
            style={{ width: `${(player.hp / player.maxHp) * 100}%` }}
          />
        </div>
      </button>

      {/* Name label */}
      <span className={`
        mt-2 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap
        ${isActive ? 'text-white bg-blue-500/30' : 'text-white/60 bg-black/20'}
        backdrop-blur-sm
      `}>
        {player.name}
      </span>

      {/* Type badge */}
      <span className={`
        text-[9px] font-bold uppercase tracking-wider mt-0.5
        ${player.type === 'ai' ? 'text-purple-400/60' : 'text-blue-400/60'}
      `}>
        {player.type === 'ai' ? player.model?.split('-')[0] || 'AI' : 'Human'}
      </span>

      {/* Popover */}
      {showPopover && (
        <PlayerPopover
          player={player}
          onClose={() => setShowPopover(false)}
        />
      )}
    </div>
  );
}

// ─── Player Popover ────────────────────────────────────────────────

function PlayerPopover({ player, onClose }: { player: Player; onClose: () => void }) {
  const stats = [
    { key: 'str', label: 'STR', value: player.stats.str },
    { key: 'dex', label: 'DEX', value: player.stats.dex },
    { key: 'con', label: 'CON', value: player.stats.con },
    { key: 'int', label: 'INT', value: player.stats.int },
    { key: 'wis', label: 'WIS', value: player.stats.wis },
    { key: 'cha', label: 'CHA', value: player.stats.cha },
  ];

  return (
    <div
      className="absolute z-50 w-56 bg-gray-900/95 backdrop-blur-md border border-white/10 rounded-lg shadow-2xl p-3 mt-2"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={onClose}
        className="absolute top-1 right-2 text-white/40 hover:text-white/80 text-sm"
      >
        ✕
      </button>

      <div className="text-white font-semibold text-sm">{player.name}</div>
      <div className="text-white/50 text-xs mb-2">{player.role} · Level {player.level}</div>

      {/* HP */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-red-400 text-xs">HP</span>
        <div className="flex-1 h-2 rounded-full bg-gray-700 overflow-hidden">
          <div
            className="h-full bg-red-400 rounded-full transition-all"
            style={{ width: `${(player.hp / player.maxHp) * 100}%` }}
          />
        </div>
        <span className="text-white/60 text-xs">{player.hp}/{player.maxHp}</span>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-1 mb-2">
        {stats.map(s => (
          <div key={s.key} className="text-center bg-white/5 rounded px-1 py-0.5">
            <div className="text-[9px] text-white/40 uppercase">{s.label}</div>
            <div className="text-sm font-bold text-white/80">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Inventory */}
      {player.inventory.length > 0 && (
        <div className="mb-2">
          <div className="text-[10px] text-white/40 uppercase mb-0.5">Inventory</div>
          <div className="flex flex-wrap gap-1">
            {player.inventory.map(item => (
              <span key={item} className="text-xs bg-white/10 rounded px-1.5 py-0.5 text-white/60">
                {item}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Personality */}
      {player.personality && (
        <div>
          <div className="text-[10px] text-white/40 uppercase mb-0.5">Personality</div>
          <p className="text-xs text-white/50 italic">{player.personality}</p>
        </div>
      )}
    </div>
  );
}
