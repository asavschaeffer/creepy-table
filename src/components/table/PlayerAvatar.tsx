'use client';

import { useState, useEffect, useRef } from 'react';
import { Player, GameMessage, DeliberationState, PlayerStatus } from '@/types';
import SpeechBubble from './SpeechBubble';

interface PlayerAvatarProps {
  player: Player;
  position: { x: number; y: number };
  isActive: boolean;
  currentStep: DeliberationState['currentStep'];
  recentMessages: GameMessage[];
  voteStatus?: 'approve' | 'reject' | 'pending';
  playerStatus?: PlayerStatus;
  recentlyAssessed?: boolean;
  onClick: () => void;
}

const ROLE_EMOJIS: Record<string, string> = {
  scout: '🏹', warrior: '⚔️', scholar: '📚', healer: '💚',
  merchant: '💰', rogue: '🗡️', ranger: '🌲', bard: '🎵',
  alchemist: '⚗️', knight: '🛡️', sorcerer: '✨', diplomat: '🤝',
};

function getEmoji(role: string): string {
  return ROLE_EMOJIS[role.toLowerCase()] || '🎭';
}

function getBubblePosition(x: number, y: number): 'top' | 'bottom' | 'left' | 'right' {
  if (y < 35) return 'top';
  if (y > 65) return 'bottom';
  if (x < 35) return 'left';
  return 'right';
}

function msgVariant(type: string): 'thought' | 'speech' | 'vote' | 'action' {
  switch (type) {
    case 'think': return 'thought';
    case 'speak': return 'speech';
    case 'vote': return 'vote';
    case 'propose': return 'action';
    default: return 'speech';
  }
}

export default function PlayerAvatar({
  player,
  position,
  isActive,
  currentStep,
  recentMessages,
  voteStatus,
  playerStatus,
  recentlyAssessed,
  onClick,
}: PlayerAvatarProps) {
  const bubblePos = getBubblePosition(position.x, position.y);
  const isPassed = playerStatus?.status === 'passed';

  const showThinkingBubble = playerStatus?.status === 'thinking';
  const showErrorBubble = playerStatus?.status === 'error';

  // ─── Pagination state ───────────────────────────────────────────
  // viewIndex tracks which message (0 = oldest, length-1 = newest) is shown.
  // Default: show the newest message. Auto-advance when new messages arrive.
  const [viewIndex, setViewIndex] = useState(recentMessages.length - 1);
  const prevLenRef = useRef(recentMessages.length);

  useEffect(() => {
    // Auto-advance to newest when a new message arrives
    if (recentMessages.length > prevLenRef.current) {
      setViewIndex(recentMessages.length - 1);
    }
    // Clamp if messages expired
    if (viewIndex >= recentMessages.length) {
      setViewIndex(Math.max(0, recentMessages.length - 1));
    }
    prevLenRef.current = recentMessages.length;
  }, [recentMessages.length, viewIndex]);

  const currentMsg = recentMessages[viewIndex] ?? null;
  const hasMultiple = recentMessages.length > 1;

  // Don't show content bubble when we only have the thinking/error overlay active
  // and no actual content messages yet
  const showContentBubble = currentMsg && !showErrorBubble;
  // Show thinking dots only if no content messages yet
  const showThinkingDots = showThinkingBubble && recentMessages.length === 0 && !showErrorBubble;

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
      {/* Passed bubble */}
      {isPassed && (
        <SpeechBubble
          content={playerStatus?.passedReason || '...'}
          playerName={player.name}
          position={bubblePos}
          variant="thought"
        />
      )}

      {/* Error bubble */}
      {showErrorBubble && (
        <SpeechBubble
          content={playerStatus?.error || 'Provider failed'}
          playerName={player.name}
          position={bubblePos}
          variant="error"
        />
      )}

      {/* Thinking dots (only before any real messages arrive) */}
      {showThinkingDots && (
        <SpeechBubble
          content=""
          playerName={player.name}
          position={bubblePos}
          variant="thinking"
        />
      )}

      {/* Main content bubble — paginated across all recent messages */}
      {showContentBubble && (
        <SpeechBubble
          key={currentMsg.id}
          content={currentMsg.content}
          playerName={player.name}
          position={bubblePos}
          variant={msgVariant(currentMsg.type)}
          isNew={viewIndex === recentMessages.length - 1}
          pagination={hasMultiple ? {
            onPrev: () => setViewIndex(i => Math.max(0, i - 1)),
            onNext: () => setViewIndex(i => Math.min(recentMessages.length - 1, i + 1)),
            hasPrev: viewIndex > 0,
            hasNext: viewIndex < recentMessages.length - 1,
            label: `${viewIndex + 1} / ${recentMessages.length}`,
          } : undefined}
        />
      )}

      {/* Avatar circle */}
      <button
        onClick={onClick}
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

        {/* Passed indicator */}
        {isPassed && (
          <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
            <span className="text-[10px]">—</span>
          </div>
        )}

        {/* OCEAN assessment indicator */}
        {recentlyAssessed && !isPassed && (
          <div className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center animate-pulse">
            <span className="text-[10px]">🔮</span>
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
    </div>
  );
}
