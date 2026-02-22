'use client';

import { Player, GameMessage, DeliberationState, PlayerStatus } from '@/types';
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
  playerStatus,
  recentlyAssessed,
  onClick,
}: PlayerAvatarProps) {
  const bubblePos = getBubblePosition(position.x, position.y);

  const isThinking = isActive && currentStep === 'thinking';
  const isSpeaking = isActive && currentStep === 'speaking';
  const isPassed = playerStatus?.status === 'passed';

  // Determine if we should show the loading thought bubble
  const showThinkingBubble = playerStatus?.status === 'thinking' && !latestThought;
  const showErrorBubble = playerStatus?.status === 'error';
  // Don't show loading bubble if we already have a real thought/speech
  const showLoadingIndicator = showThinkingBubble && !latestSpeech && !latestVote;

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
      {/* Passed bubble - shown briefly when player decides not to speak */}
      {isPassed && (
        <SpeechBubble
          content={playerStatus?.passedReason || '...'}
          playerName={player.name}
          position={bubblePos}
          variant="thought"
        />
      )}

      {/* Error bubble - shown when provider fails */}
      {showErrorBubble && (
        <SpeechBubble
          content={playerStatus?.error || 'Provider failed'}
          playerName={player.name}
          position={bubblePos}
          variant="error"
        />
      )}

      {/* Loading thought bubble - shown while AI is reasoning */}
      {showLoadingIndicator && !showErrorBubble && (
        <SpeechBubble
          content=""
          playerName={player.name}
          position={bubblePos}
          variant="thinking"
        />
      )}

      {/* Thought bubble */}
      {latestThought && !showErrorBubble && (
        <SpeechBubble
          content={latestThought.content}
          playerName={player.name}
          position={bubblePos}
          variant="thought"
        />
      )}

      {/* Speech bubble */}
      {latestSpeech && !latestVote && !showErrorBubble && (
        <SpeechBubble
          content={latestSpeech.content}
          playerName={player.name}
          position={bubblePos === 'top' ? 'left' : bubblePos === 'bottom' ? 'right' : bubblePos}
          variant="speech"
        />
      )}

      {/* Vote bubble */}
      {latestVote && !showErrorBubble && (
        <SpeechBubble
          content={latestVote.content}
          playerName={player.name}
          position={bubblePos}
          variant="vote"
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
        {isPassed && !isThinking && !isSpeaking && (
          <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
            <span className="text-[10px]">—</span>
          </div>
        )}

        {/* OCEAN assessment indicator */}
        {recentlyAssessed && !isThinking && !isSpeaking && (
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
