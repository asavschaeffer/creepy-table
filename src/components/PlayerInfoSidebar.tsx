'use client';

import { useState, useRef, useEffect } from 'react';
import { Player, GameMessage, OceanScores } from '@/types';

interface PlayerInfoSidebarProps {
  player: Player;
  messages: GameMessage[];
  onClose: () => void;
}

const ROLE_EMOJIS: Record<string, string> = {
  scout: '🏹', warrior: '⚔️', scholar: '📚', healer: '💚',
  merchant: '💰', rogue: '🗡️', ranger: '🌲', bard: '🎵',
  alchemist: '⚗️', knight: '🛡️', sorcerer: '✨', diplomat: '🤝',
};

function getEmoji(role: string): string {
  return ROLE_EMOJIS[role.toLowerCase()] || '🎭';
}

// ─── Relative time helper ──────────────────────────────────────────

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

// ─── Message type config ───────────────────────────────────────────

const MSG_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  think:  { icon: '💭', color: 'text-white/30', label: 'thought' },
  speak:  { icon: '💬', color: 'text-white/60', label: 'said' },
  vote:   { icon: '🗳', color: 'text-emerald-400/70', label: 'voted' },
  propose:{ icon: '📋', color: 'text-amber-400/70', label: 'proposed' },
};

// ─── OCEAN Bar with highlight ──────────────────────────────────────

function OceanBar({ label, value, changed }: { label: string; value: number; changed: boolean }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-white/40 w-[5ch] shrink-0">{label.slice(0, 1)}</span>
      <div className={`flex-1 h-1.5 rounded-full overflow-hidden transition-colors duration-300 ${changed ? 'bg-indigo-400/20' : 'bg-white/5'}`}>
        <div
          className={`h-full rounded-full transition-all duration-700 ${changed ? 'bg-indigo-400' : 'bg-indigo-400/60'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`text-[10px] font-mono w-6 text-right transition-colors duration-300 ${changed ? 'text-indigo-300' : 'text-white/30'}`}>
        {Math.round(value)}
      </span>
    </div>
  );
}

// ─── Timeline entry ────────────────────────────────────────────────

function TimelineEntry({ message, onClick }: { message: GameMessage; onClick: () => void }) {
  const config = MSG_CONFIG[message.type];
  if (!config) return null;

  const isThought = message.type === 'think';
  const snippet = message.content.length > 80
    ? message.content.slice(0, 80) + '...'
    : message.content;

  return (
    <button
      onClick={onClick}
      className="w-full text-left px-2 py-1.5 rounded hover:bg-white/5 transition-colors cursor-pointer"
    >
      <div className="flex items-start gap-1.5">
        <span className="text-[10px] mt-0.5 shrink-0">{config.icon}</span>
        <div className="flex-1 min-w-0">
          <span className={`text-[11px] leading-snug ${isThought ? 'italic text-white/30' : config.color}`}>
            {snippet}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between mt-0.5 pl-4">
        <span className="text-[9px] text-white/15">{config.label}</span>
        <span className="text-[9px] text-white/15">{timeAgo(message.timestamp)}</span>
      </div>
    </button>
  );
}

// ─── Message detail view ───────────────────────────────────────────

function MessageDetail({ message, onBack }: { message: GameMessage; onBack: () => void }) {
  const config = MSG_CONFIG[message.type];
  if (!config) return null;

  const isThought = message.type === 'think';

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/5">
        <button
          onClick={onBack}
          className="text-white/30 hover:text-white/60 text-xs"
        >
          ← back
        </button>
        <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider">
          {config.icon} {config.label}
        </span>
        <span className="ml-auto text-[9px] text-white/20">{timeAgo(message.timestamp)}</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2 scrollbar-thin">
        <p className={`text-xs leading-relaxed whitespace-pre-wrap ${isThought ? 'italic text-white/35' : 'text-white/60'}`}>
          {message.content}
        </p>
      </div>
    </div>
  );
}

// ─── Main Sidebar ──────────────────────────────────────────────────

export default function PlayerInfoSidebar({ player, messages, onClose }: PlayerInfoSidebarProps) {
  const hpPct = player.hp / player.maxHp;
  const [selectedMessage, setSelectedMessage] = useState<GameMessage | null>(null);

  // Track previous OCEAN values to detect changes
  const prevOceanRef = useRef<OceanScores | null>(null);
  const [changedTraits, setChangedTraits] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (prevOceanRef.current) {
      const prev = prevOceanRef.current;
      const changed = new Set<string>();
      for (const key of Object.keys(player.ocean) as (keyof OceanScores)[]) {
        if (Math.round(player.ocean[key]) !== Math.round(prev[key])) {
          changed.add(key);
        }
      }
      if (changed.size > 0) {
        setChangedTraits(changed);
        // Clear highlight after 2 seconds
        const timer = setTimeout(() => setChangedTraits(new Set()), 2000);
        return () => clearTimeout(timer);
      }
    }
    prevOceanRef.current = { ...player.ocean };
  }, [player.ocean]);

  // Filter messages for this player (think, speak, vote, propose)
  const playerMessages = messages
    .filter(m => m.playerId === player.id && MSG_CONFIG[m.type])
    .reverse(); // newest first

  return (
    <div className="w-56 h-full flex flex-col bg-gray-900/50 backdrop-blur-md border-r border-white/10">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
        <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider">Player Info</span>
        <button
          onClick={onClose}
          className="text-white/30 hover:text-white/60 text-sm px-1"
        >
          ✕
        </button>
      </div>

      {/* Player identity */}
      <div className="px-3 pt-3 pb-2 border-b border-white/5">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xl">{getEmoji(player.role)}</span>
          <div>
            <div className="text-white font-semibold text-sm">{player.name}</div>
            <div className="text-white/40 text-xs">{player.role} · Lvl {player.level}</div>
          </div>
        </div>
        <span className={`
          inline-block text-[9px] font-bold uppercase tracking-wider mt-1 px-1.5 py-0.5 rounded
          ${player.type === 'ai'
            ? 'bg-purple-500/15 text-purple-400/70'
            : 'bg-blue-500/15 text-blue-400/70'
          }
        `}>
          {player.type === 'ai' ? player.model || 'AI' : 'Human'}
        </span>
      </div>

      {/* HP */}
      <div className="px-3 py-2 border-b border-white/5">
        <div className="text-[10px] text-white/40 uppercase tracking-wider mb-1">Health</div>
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2.5 rounded-full bg-gray-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                hpPct > 0.5 ? 'bg-green-400' : hpPct > 0.25 ? 'bg-yellow-400' : 'bg-red-400'
              }`}
              style={{ width: `${hpPct * 100}%` }}
            />
          </div>
          <span className="text-white/50 text-xs font-mono">{player.hp}/{player.maxHp}</span>
        </div>
      </div>

      {/* Inventory */}
      <div className="px-3 py-2 border-b border-white/5">
        <div className="text-[10px] text-white/40 uppercase tracking-wider mb-1.5">Inventory</div>
        {player.inventory.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {player.inventory.map(item => (
              <span key={item} className="text-xs bg-white/10 rounded px-1.5 py-0.5 text-white/60">
                {item}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs text-white/20">Empty</span>
        )}
      </div>

      {/* OCEAN Personality Profile */}
      <div className="px-3 py-2 border-b border-white/5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider">Personality</span>
          {player.actionsObserved > 0 && (
            <span className="text-[9px] text-white/20">{player.actionsObserved} obs.</span>
          )}
        </div>
        {player.actionsObserved === 0 ? (
          <span className="text-xs text-white/20">No observations yet</span>
        ) : (
          <div className="space-y-1.5">
            <OceanBar label="Openness" value={player.ocean.openness} changed={changedTraits.has('openness')} />
            <OceanBar label="Conscientiousness" value={player.ocean.conscientiousness} changed={changedTraits.has('conscientiousness')} />
            <OceanBar label="Extraversion" value={player.ocean.extraversion} changed={changedTraits.has('extraversion')} />
            <OceanBar label="Agreeableness" value={player.ocean.agreeableness} changed={changedTraits.has('agreeableness')} />
            <OceanBar label="Neuroticism" value={player.ocean.neuroticism} changed={changedTraits.has('neuroticism')} />
          </div>
        )}
      </div>

      {/* Activity Timeline / Message Detail */}
      {selectedMessage ? (
        <MessageDetail message={selectedMessage} onBack={() => setSelectedMessage(null)} />
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-3 py-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/40 font-medium uppercase tracking-wider">Activity</span>
              <span className="text-[9px] text-white/20">{playerMessages.length}</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-1 pb-2 scrollbar-thin">
            {playerMessages.length === 0 ? (
              <span className="text-xs text-white/20 px-2">No activity yet</span>
            ) : (
              <div className="space-y-0.5">
                {playerMessages.map(msg => (
                  <TimelineEntry key={msg.id} message={msg} onClick={() => setSelectedMessage(msg)} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
