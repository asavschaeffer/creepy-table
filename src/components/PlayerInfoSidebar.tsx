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

// ─── Collapsible Section ───────────────────────────────────────────

function CollapsibleSection({
  title,
  defaultOpen = false,
  badge,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  badge?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-white/5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/50 font-medium uppercase tracking-wider font-[Cinzel]">{title}</span>
          {badge && <span className="text-[10px] text-white/30">{badge}</span>}
        </div>
        <span className={`text-[10px] text-white/30 transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`}>
          ▾
        </span>
      </button>
      {open && (
        <div className="px-4 pb-2.5">
          {children}
        </div>
      )}
    </div>
  );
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

const OCEAN_TRAITS: { key: keyof OceanScores; label: string; description: string }[] = [
  { key: 'openness', label: 'Open', description: 'Openness: Curiosity, creativity, willingness to try novel approaches and consider unconventional ideas.' },
  { key: 'conscientiousness', label: 'Conscient.', description: 'Conscientiousness: Discipline, planning ahead, reliability, and follow-through on commitments.' },
  { key: 'extraversion', label: 'Extravert.', description: 'Extraversion: Initiative in discussion, speaking up, assertiveness, and tendency to lead or energize the group.' },
  { key: 'agreeableness', label: 'Agreeable.', description: 'Agreeableness: Cooperation, compromise, empathy, and willingness to support others over self-interest.' },
  { key: 'neuroticism', label: 'Neurotic.', description: 'Neuroticism: Anxiety, risk aversion, emotional reactivity, hesitation, and tendency to change positions under pressure.' },
];

function OceanRadar({ ocean, changedTraits }: { ocean: OceanScores; changedTraits: Set<string> }) {
  const cx = 80;
  const cy = 80;
  const maxR = 55;
  const gridR = maxR * 0.5;
  const angleOffset = -Math.PI / 2;

  function polarToXY(angleFrac: number, radius: number): [number, number] {
    const angle = angleOffset + (angleFrac / 5) * 2 * Math.PI;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  }

  const outerPts = Array.from({ length: 5 }, (_, i) => polarToXY(i, maxR));
  const outerPath = outerPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';

  const midPts = Array.from({ length: 5 }, (_, i) => polarToXY(i, gridR));
  const midPath = midPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';

  const dataPts = OCEAN_TRAITS.map((t, i) => {
    const r = (ocean[t.key] / 100) * maxR;
    return polarToXY(i, r);
  });
  const dataPath = dataPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';

  const hasChanges = changedTraits.size > 0;

  // SVG viewBox dimensions (matches the viewBox below)
  const vbX = -10;
  const vbY = -5;
  const vbW = 180;
  const vbH = 170;

  // Label positions in SVG coordinates, converted to percentages for HTML overlay
  const labelR = maxR + 18;
  const labelPositions = OCEAN_TRAITS.map((t, i) => {
    const [x, y] = polarToXY(i, labelR);
    const pctX = ((x - vbX) / vbW) * 100;
    const pctY = ((y - vbY) / vbH) * 100;
    let align: 'center' | 'left' | 'right' = 'center';
    if (x < cx - 10) align = 'right';
    else if (x > cx + 10) align = 'left';
    return { pctX, pctY, align, trait: t, changed: changedTraits.has(t.key) };
  });

  return (
    <div className="relative w-full max-w-[180px] mx-auto">
      {/* SVG chart — no labels */}
      <svg viewBox="-10 -5 180 170" className="w-full" overflow="visible">
        {Array.from({ length: 5 }, (_, i) => {
          const [x2, y2] = outerPts[i];
          return <line key={i} x1={cx} y1={cy} x2={x2} y2={y2} stroke="rgba(255,255,255,0.08)" strokeWidth="0.5" />;
        })}
        <path d={outerPath} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
        <path d={midPath} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" strokeDasharray="2 2" />
        <path
          d={dataPath}
          fill={hasChanges ? 'rgba(129,140,248,0.25)' : 'rgba(129,140,248,0.15)'}
          stroke={hasChanges ? 'rgba(129,140,248,0.9)' : 'rgba(129,140,248,0.5)'}
          strokeWidth="1.5"
          className="transition-all duration-700"
        />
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
        {/* Score values */}
        {dataPts.map((p, i) => {
          const val = Math.round(ocean[OCEAN_TRAITS[i].key]);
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

      {/* HTML labels overlaid — positioned to match SVG coordinates */}
      {labelPositions.map(({ pctX, pctY, align, trait, changed }) => (
        <Tooltip key={trait.key}>
          <TooltipTrigger asChild>
            <span
              className={`absolute cursor-help text-[7px] font-medium whitespace-nowrap transition-colors duration-500 -translate-y-1/2 ${changed ? 'text-indigo-300' : 'text-white/40'}`}
              style={{
                left: `${pctX}%`,
                top: `${pctY}%`,
                textAlign: align,
                transform: `translate(${align === 'right' ? '-100%' : align === 'left' ? '0%' : '-50%'}, -50%)`,
              }}
            >
              {trait.label}
            </span>
          </TooltipTrigger>
          <TooltipContent variant="uncommon" className="max-w-[200px]">
            <p className="text-xs leading-snug">{trait.description}</p>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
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

// ─── Activity Section (collapsible with detail view) ───────────────

function ActivitySection({
  selectedMessage,
  selectedIdx,
  setSelectedIdx,
  playerMessages,
}: {
  selectedMessage: GameMessage | null;
  selectedIdx: number | null;
  setSelectedIdx: (idx: number | null) => void;
  playerMessages: GameMessage[];
}) {
  const [open, setOpen] = useState(true);

  if (selectedMessage && selectedIdx !== null) {
    return (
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
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/50 font-medium uppercase tracking-wider font-[Cinzel]">Activity</span>
          <span className="text-[10px] text-white/30">{playerMessages.length}</span>
        </div>
        <span className={`text-[10px] text-white/30 transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`}>
          ▾
        </span>
      </button>
      {open && (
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
      )}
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

      {/* Player identity + HP */}
      <div className="px-4 pt-3 pb-2.5 border-b border-white/5">
        <div className="flex items-center gap-2.5 mb-1.5">
          <span className="text-2xl">{getEmoji(player.role)}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-white font-semibold text-sm">{player.name}</span>
              <span className="text-white/30 text-xs font-mono">{player.hp}/{player.maxHp}</span>
            </div>
            <div className="text-white/50 text-xs">{player.role} · Lvl {player.level}</div>
          </div>
        </div>
        {/* HP bar */}
        <div className="flex items-center gap-2 mb-1.5">
          <div className="flex-1 h-1.5 rounded-full bg-gray-700/60 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                hpPct > 0.5 ? 'bg-green-400' : hpPct > 0.25 ? 'bg-yellow-400' : 'bg-red-400'
              }`}
              style={{ width: `${hpPct * 100}%` }}
            />
          </div>
        </div>
        <Badge variant="outline" size="sm" className={player.type === 'ai' ? 'text-purple-400/70' : 'text-blue-400/70'}>
          {player.type === 'ai' ? player.model || 'AI' : 'Human'}
        </Badge>
      </div>

      {/* Inventory */}
      <CollapsibleSection title="Inventory" badge={`${player.inventory.length}`}>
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
      </CollapsibleSection>

      {/* OCEAN Personality — Radar Chart */}
      <CollapsibleSection title="Personality" defaultOpen badge={player.actionsObserved > 0 ? `${player.actionsObserved} obs.` : undefined}>
        {player.actionsObserved === 0 ? (
          <div className="py-4 text-center">
            <span className="text-xs text-white/25">No observations yet</span>
          </div>
        ) : (
          <OceanRadar ocean={player.ocean} changedTraits={changedTraits} />
        )}
      </CollapsibleSection>

      {/* Therapist Notes */}
      {notes && (
        <CollapsibleSection title="Notes">
          <p className="text-xs text-white/45 leading-snug italic">
            {notes}
          </p>
        </CollapsibleSection>
      )}

      {/* Relationships */}
      {relationships.length > 0 && (
        <CollapsibleSection title="Relationships" badge={`${relationships.length}`}>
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
        </CollapsibleSection>
      )}

      {/* Activity Timeline / Message Detail */}
      <ActivitySection
        selectedMessage={selectedMessage}
        selectedIdx={selectedIdx}
        setSelectedIdx={setSelectedIdx}
        playerMessages={playerMessages}
      />
    </div>
  );
}
