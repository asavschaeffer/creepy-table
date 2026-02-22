'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Player, GameMessage, OceanScores, Relationship } from '@/types';
import { Button } from '@/components/ui/warcraftcn/button';
import { Badge } from '@/components/ui/warcraftcn/badge';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipTitle } from '@/components/ui/warcraftcn/tooltip';

interface RelationshipEntry {
  playerName: string;
  relationship: Relationship;
}

interface PlayerInfoSidebarProps {
  player: Player;
  messages: GameMessage[];
  notes: string;
  relationships: RelationshipEntry[];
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
  think:   { icon: '💭', color: 'text-white/50', label: 'thought' },
  speak:   { icon: '💬', color: 'text-white/70', label: 'said' },
  vote:    { icon: '🗳', color: 'text-emerald-400/80', label: 'voted' },
  propose: { icon: '📋', color: 'text-amber-400/80', label: 'proposed' },
};

// ─── OCEAN Radar Chart (SVG) ───────────────────────────────────────

const OCEAN_TRAITS: { key: keyof OceanScores; label: string }[] = [
  { key: 'openness', label: 'Openness' },
  { key: 'conscientiousness', label: 'Conscientiousness' },
  { key: 'extraversion', label: 'Extraversion' },
  { key: 'agreeableness', label: 'Agreeableness' },
  { key: 'neuroticism', label: 'Neuroticism' },
];

function OceanRadar({ ocean, changedTraits }: { ocean: OceanScores; changedTraits: Set<string> }) {
  const cx = 80;
  const cy = 80;
  const maxR = 55;
  const gridR = maxR * 0.5; // 50% reference ring
  const angleOffset = -Math.PI / 2; // start from top

  function polarToXY(angleFrac: number, radius: number): [number, number] {
    const angle = angleOffset + (angleFrac / 5) * 2 * Math.PI;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  }

  // Outer pentagon (100%)
  const outerPts = Array.from({ length: 5 }, (_, i) => polarToXY(i, maxR));
  const outerPath = outerPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';

  // Mid pentagon (50%)
  const midPts = Array.from({ length: 5 }, (_, i) => polarToXY(i, gridR));
  const midPath = midPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';

  // Data polygon
  const dataPts = OCEAN_TRAITS.map((t, i) => {
    const r = (ocean[t.key] / 100) * maxR;
    return polarToXY(i, r);
  });
  const dataPath = dataPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';

  const hasChanges = changedTraits.size > 0;

  // Label positions — push further out from the pentagon
  const labelR = maxR + 18;
  const labelPositions = OCEAN_TRAITS.map((t, i) => {
    const [x, y] = polarToXY(i, labelR);
    // Text anchor based on position
    let anchor: 'middle' | 'start' | 'end' = 'middle';
    if (x < cx - 10) anchor = 'end';
    else if (x > cx + 10) anchor = 'start';
    return { x, y: y + 3, anchor, trait: t, changed: changedTraits.has(t.key) };
  });

  return (
    <svg viewBox="0 0 160 160" className="w-full max-w-[180px] mx-auto">
      {/* Grid lines */}
      {Array.from({ length: 5 }, (_, i) => {
        const [x1, y1] = [cx, cy];
        const [x2, y2] = outerPts[i];
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.08)" strokeWidth="0.5" />;
      })}

      {/* Grid pentagons */}
      <path d={outerPath} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
      <path d={midPath} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" strokeDasharray="2 2" />

      {/* Data polygon */}
      <path
        d={dataPath}
        fill={hasChanges ? 'rgba(129,140,248,0.25)' : 'rgba(129,140,248,0.15)'}
        stroke={hasChanges ? 'rgba(129,140,248,0.9)' : 'rgba(129,140,248,0.5)'}
        strokeWidth="1.5"
        className="transition-all duration-700"
      />

      {/* Data points */}
      {dataPts.map((p, i) => (
        <circle
          key={i}
          cx={p[0]}
          cy={p[1]}
          r={changedTraits.has(OCEAN_TRAITS[i].key) ? 3 : 2}
          fill={changedTraits.has(OCEAN_TRAITS[i].key) ? 'rgba(129,140,248,1)' : 'rgba(129,140,248,0.7)'}
          className="transition-all duration-500"
        />
      ))}

      {/* Labels */}
      {labelPositions.map(({ x, y, anchor, trait, changed }) => (
        <text
          key={trait.key}
          x={x}
          y={y}
          textAnchor={anchor}
          className={`text-[7px] font-medium transition-colors duration-500 ${changed ? 'fill-indigo-300' : 'fill-white/40'}`}
        >
          {trait.label}
        </text>
      ))}

      {/* Score values next to points */}
      {dataPts.map((p, i) => {
        const val = Math.round(ocean[OCEAN_TRAITS[i].key]);
        // Offset the score toward the outside
        const [lx, ly] = polarToXY(i, (ocean[OCEAN_TRAITS[i].key] / 100) * maxR + 10);
        return (
          <text
            key={`val-${i}`}
            x={lx}
            y={ly + 2.5}
            textAnchor="middle"
            className={`text-[6.5px] font-mono transition-colors duration-500 ${changedTraits.has(OCEAN_TRAITS[i].key) ? 'fill-indigo-300' : 'fill-white/25'}`}
          >
            {val}
          </text>
        );
      })}
    </svg>
  );
}

// ─── Timeline entry ────────────────────────────────────────────────

function TimelineEntry({ message, onClick }: { message: GameMessage; onClick: () => void }) {
  const config = MSG_CONFIG[message.type];
  if (!config) return null;

  const isThought = message.type === 'think';
  const snippet = message.content.length > 100
    ? message.content.slice(0, 100) + '...'
    : message.content;

  return (
    <button
      onClick={onClick}
      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group"
    >
      <div className="flex items-start gap-2">
        <span className="text-xs mt-0.5 shrink-0 opacity-70">{config.icon}</span>
        <div className="flex-1 min-w-0">
          <span className={`text-xs leading-snug ${isThought ? 'italic text-white/40' : config.color}`}>
            {snippet}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between mt-1 pl-6">
        <span className="text-[10px] text-white/30">{config.label}</span>
        <span className="text-[10px] text-white/30">{timeAgo(message.timestamp)}</span>
      </div>
    </button>
  );
}

// ─── Message detail view ───────────────────────────────────────────

function MessageDetail({
  message,
  onBack,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  position,
  total,
}: {
  message: GameMessage;
  onBack: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  position: number;
  total: number;
}) {
  const config = MSG_CONFIG[message.type];
  if (!config) return null;

  const isThought = message.type === 'think';

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/5">
        <Button variant="frame" className="text-xs px-2 py-0.5" onClick={onBack}>← back</Button>
        <span className="text-[10px] text-white/50 font-medium uppercase tracking-wider">
          {config.icon} {config.label}
        </span>
        <span className="ml-auto text-[10px] text-white/30">{timeAgo(message.timestamp)}</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 py-3 scrollbar-thin">
        <p className={`text-xs leading-relaxed whitespace-pre-wrap ${isThought ? 'italic text-white/45' : 'text-white/70'}`}>
          {message.content}
        </p>
      </div>

      {/* Prev / Next footer */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-white/5">
        <Button variant="frame" className="text-xs px-2 py-0.5" onClick={onPrev} disabled={!hasPrev}>‹ prev</Button>
        <span className="text-[10px] text-white/30 font-mono">{position} / {total}</span>
        <Button variant="frame" className="text-xs px-2 py-0.5" onClick={onNext} disabled={!hasNext}>next ›</Button>
      </div>
    </div>
  );
}

// ─── Main Sidebar ──────────────────────────────────────────────────

const SENTIMENT_CONFIG: Record<number, { label: string; color: string }> = {
  [-2]: { label: 'Hostile', color: 'text-red-400' },
  [-1]: { label: 'Wary', color: 'text-orange-400' },
  [0]: { label: 'Neutral', color: 'text-white/50' },
  [1]: { label: 'Friendly', color: 'text-emerald-400' },
  [2]: { label: 'Bonded', color: 'text-blue-400' },
};

export default function PlayerInfoSidebar({ player, messages, notes, relationships, onClose }: PlayerInfoSidebarProps) {
  const hpPct = player.hp / player.maxHp;
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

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
        const timer = setTimeout(() => setChangedTraits(new Set()), 2500);
        return () => clearTimeout(timer);
      }
    }
    prevOceanRef.current = { ...player.ocean };
  }, [player.ocean]);

  // Filter messages for this player (think, speak, vote, propose), newest first
  const playerMessages = useMemo(
    () => messages.filter(m => m.playerId === player.id && MSG_CONFIG[m.type]).reverse(),
    [messages, player.id],
  );

  const selectedMessage = selectedIdx !== null ? playerMessages[selectedIdx] : null;

  return (
    <div className="w-72 h-full flex flex-col bg-gray-900/50 backdrop-blur-md border-r border-white/10">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
        <span className="text-[10px] text-white/50 font-medium uppercase tracking-wider font-[Cinzel]">Player Info</span>
        <Button variant="frame" className="text-sm px-1" onClick={onClose}>✕</Button>
      </div>

      {/* Player identity */}
      <div className="px-4 pt-3 pb-2 border-b border-white/5">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="text-2xl">{getEmoji(player.role)}</span>
          <div>
            <div className="text-white font-semibold text-sm">{player.name}</div>
            <div className="text-white/50 text-xs">{player.role} · Lvl {player.level}</div>
          </div>
        </div>
        <Badge variant="outline" size="sm" className={player.type === 'ai' ? 'text-purple-400/70' : 'text-blue-400/70'}>
          {player.type === 'ai' ? player.model || 'AI' : 'Human'}
        </Badge>
      </div>

      {/* HP */}
      <div className="px-4 py-2.5 border-b border-white/5">
        <div className="text-[10px] text-white/50 uppercase tracking-wider mb-1.5 font-[Cinzel]">Health</div>
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 rounded-full bg-gray-700/60 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                hpPct > 0.5 ? 'bg-green-400' : hpPct > 0.25 ? 'bg-yellow-400' : 'bg-red-400'
              }`}
              style={{ width: `${hpPct * 100}%` }}
            />
          </div>
          <span className="text-white/60 text-xs font-mono">{player.hp}/{player.maxHp}</span>
        </div>
      </div>

      {/* Inventory */}
      <div className="px-4 py-2.5 border-b border-white/5">
        <div className="text-[10px] text-white/50 uppercase tracking-wider mb-1.5 font-[Cinzel]">Inventory</div>
        {player.inventory.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {player.inventory.map(item => (
              <Tooltip key={item}>
                <TooltipTrigger asChild>
                  <div>
                    <Badge variant="outline" size="sm">{item}</Badge>
                  </div>
                </TooltipTrigger>
                <TooltipContent variant="uncommon">
                  <TooltipTitle>{item}</TooltipTitle>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        ) : (
          <span className="text-xs text-white/30">Empty</span>
        )}
      </div>

      {/* OCEAN Personality — Radar Chart */}
      <div className="px-4 py-2.5 border-b border-white/5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] text-white/50 font-medium uppercase tracking-wider font-[Cinzel]">Personality</span>
          {player.actionsObserved > 0 && (
            <span className="text-[10px] text-white/30">{player.actionsObserved} obs.</span>
          )}
        </div>
        {player.actionsObserved === 0 ? (
          <div className="py-4 text-center">
            <span className="text-xs text-white/25">No observations yet</span>
          </div>
        ) : (
          <OceanRadar ocean={player.ocean} changedTraits={changedTraits} />
        )}
      </div>

      {/* Therapist Notes */}
      {notes && (
        <div className="px-4 py-2.5 border-b border-white/5">
          <div className="text-[10px] text-white/50 uppercase tracking-wider mb-1.5 font-[Cinzel]">Notes</div>
          <p className="text-xs text-white/45 leading-snug italic">
            {notes}
          </p>
        </div>
      )}

      {/* Relationships */}
      {relationships.length > 0 && (
        <div className="px-4 py-2.5 border-b border-white/5">
          <div className="text-[10px] text-white/50 uppercase tracking-wider mb-1.5 font-[Cinzel]">Relationships</div>
          <div className="space-y-1.5">
            {relationships.map(({ playerName, relationship: rel }) => {
              const config = SENTIMENT_CONFIG[rel.sentiment] || SENTIMENT_CONFIG[0];
              return (
                <div key={playerName}>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-white/70 font-medium">{playerName}</span>
                    <span className={`text-[10px] ${config.color}`}>{config.label}</span>
                  </div>
                  <p className="text-[11px] text-white/40 leading-snug pl-0.5">{rel.summary}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Activity Timeline / Message Detail */}
      {selectedMessage && selectedIdx !== null ? (
        <MessageDetail
          message={selectedMessage}
          onBack={() => setSelectedIdx(null)}
          onPrev={() => setSelectedIdx(Math.min(selectedIdx + 1, playerMessages.length - 1))}
          onNext={() => setSelectedIdx(Math.max(selectedIdx - 1, 0))}
          hasPrev={selectedIdx < playerMessages.length - 1}
          hasNext={selectedIdx > 0}
          position={playerMessages.length - selectedIdx}
          total={playerMessages.length}
        />
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-4 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/50 font-medium uppercase tracking-wider font-[Cinzel]">Activity</span>
              <span className="text-[10px] text-white/30">{playerMessages.length}</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-1.5 pb-2 scrollbar-thin">
            {playerMessages.length === 0 ? (
              <span className="text-xs text-white/30 px-2.5">No activity yet</span>
            ) : (
              <div className="divide-y divide-white/5">
                {playerMessages.map((msg, i) => (
                  <TimelineEntry key={msg.id} message={msg} onClick={() => setSelectedIdx(i)} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
