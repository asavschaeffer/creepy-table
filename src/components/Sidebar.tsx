'use client';

import { useState, useRef, useEffect } from 'react';
import { Session, GameMessage, HistoryEntry } from '@/types';

interface SidebarProps {
  session: Session;
  currentHumanId: string | null;
  onSendMessage: (content: string) => void;
  onVote: (vote: 'approve' | 'reject') => void;
  onPause: () => void;
  onResume: () => void;
  onSpeedChange: (speed: number) => void;
}

export default function Sidebar({
  session,
  currentHumanId,
  onSendMessage,
  onVote,
  onPause,
  onResume,
  onSpeedChange,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<'log' | 'history' | 'controls'>('log');
  const [input, setInput] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [session.messages.length]);

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="fixed right-0 top-1/2 -translate-y-1/2 z-40 bg-gray-900/90 backdrop-blur-md border border-white/10 rounded-l-lg px-2 py-4 text-white/60 hover:text-white/80 transition-colors"
      >
        <span className="text-lg">◀</span>
      </button>
    );
  }

  return (
    <div className="w-80 h-full flex flex-col bg-gray-900/50 backdrop-blur-md border-l border-white/10">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
        <div className="flex gap-1">
          {(['log', 'history', 'controls'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                tab === t
                  ? 'bg-white/10 text-white'
                  : 'text-white/40 hover:text-white/60'
              }`}
            >
              {t === 'log' ? 'Messages' : t === 'history' ? 'History' : 'Controls'}
            </button>
          ))}
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="text-white/30 hover:text-white/60 text-sm px-1"
        >
          ▶
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {tab === 'log' && (
          <MessageLog
            messages={session.messages}
            logRef={logRef}
          />
        )}
        {tab === 'history' && (
          <HistoryPanel history={session.history} />
        )}
        {tab === 'controls' && (
          <ControlsPanel
            session={session}
            onPause={onPause}
            onResume={onResume}
            onSpeedChange={onSpeedChange}
          />
        )}
      </div>

      {/* Proposal / Vote bar */}
      {session.currentProposal && currentHumanId && session.currentProposal.votes[currentHumanId] === 'pending' && (
        <div className="border-t border-white/10 p-3">
          <div className="text-xs text-white/50 mb-1">Vote on proposal:</div>
          <div className="text-sm text-white/80 mb-2 italic">
            &quot;{session.currentProposal.action}&quot;
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onVote('approve')}
              className="flex-1 py-1.5 rounded bg-emerald-600/80 hover:bg-emerald-500/80 text-white text-sm font-medium transition-colors"
            >
              Approve
            </button>
            <button
              onClick={() => onVote('reject')}
              className="flex-1 py-1.5 rounded bg-red-600/80 hover:bg-red-500/80 text-white text-sm font-medium transition-colors"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {/* Human input */}
      {currentHumanId && session.status === 'active' && (
        <div className="border-t border-white/10 p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (input.trim()) {
                onSendMessage(input.trim());
                setInput('');
              }
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Say something to the group..."
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-white/20"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="px-3 py-2 bg-blue-600/80 hover:bg-blue-500/80 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-sm text-white font-medium transition-colors"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

// ─── Message Log ───────────────────────────────────────────────────

const MESSAGE_ICONS: Record<string, string> = {
  think: '💭',
  speak: '💬',
  propose: '📋',
  vote: '🗳️',
  dm_narration: '📜',
  dice_roll: '🎲',
  scene_start: '🌅',
  scene_end: '🌙',
  system: '⚙️',
};

const MESSAGE_COLORS: Record<string, string> = {
  think: 'text-white/40 italic',
  speak: 'text-white/80',
  propose: 'text-amber-300/80',
  vote: 'text-emerald-300/80',
  dm_narration: 'text-purple-300/80',
  dice_roll: 'text-yellow-300/80 font-mono',
  scene_start: 'text-blue-300/80',
  scene_end: 'text-gray-400/80',
  system: 'text-white/30',
};

function MessageLog({
  messages,
  logRef,
}: {
  messages: GameMessage[];
  logRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={logRef} className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin">
      {messages.map((msg) => {
        const isAIError = msg.type === 'system' && msg.content.startsWith('[AI Error]');
        return (
          <div key={msg.id} className={`flex gap-2 text-sm ${isAIError ? 'bg-red-900/20 border border-red-500/20 rounded-lg px-2 py-1.5 -mx-1' : ''}`}>
            <span className="flex-shrink-0 w-5 text-center">
              {isAIError ? '⚠️' : MESSAGE_ICONS[msg.type] || '·'}
            </span>
            <div className="min-w-0">
              {msg.playerName !== 'DM' && msg.type !== 'system' && (
                <span className="font-medium text-white/60 text-xs">
                  {msg.playerName}:{' '}
                </span>
              )}
              {isAIError && msg.playerName && msg.playerName !== 'DM' && (
                <span className="font-medium text-red-300/60 text-xs">
                  {msg.playerName}:{' '}
                </span>
              )}
              <span className={isAIError ? 'text-red-300/80 text-xs' : (MESSAGE_COLORS[msg.type] || 'text-white/60')}>
                {isAIError ? msg.content.replace('[AI Error] ', '') : msg.content}
              </span>
            </div>
          </div>
        );
      })}
      {messages.length === 0 && (
        <div className="text-center text-white/20 text-sm py-8">
          Waiting for the game to begin...
        </div>
      )}
    </div>
  );
}

// ─── History Panel ─────────────────────────────────────────────────

function HistoryPanel({ history }: { history: HistoryEntry[] }) {
  const [expandedScene, setExpandedScene] = useState<number | null>(null);

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin">
      {history.length === 0 ? (
        <div className="text-center text-white/20 text-sm py-8">
          No history yet...
        </div>
      ) : (
        [...history].reverse().map((entry, i) => (
          <div key={i} className="border border-white/5 rounded-lg overflow-hidden">
            <button
              onClick={() => setExpandedScene(expandedScene === i ? null : i)}
              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors"
            >
              <span className="text-xs text-white/30">#{entry.sceneNumber}</span>
              <span className="text-xs text-white/60 flex-1 truncate">
                {entry.sceneDescription.slice(0, 60)}...
              </span>
              <span className="text-white/20 text-xs">
                {expandedScene === i ? '▾' : '▸'}
              </span>
            </button>
            {expandedScene === i && (
              <div className="px-3 pb-3 space-y-2">
                <p className="text-xs text-white/50">{entry.sceneDescription}</p>
                <div className="text-xs">
                  <span className="text-amber-300/60">Proposal: </span>
                  <span className="text-white/50">{entry.proposal}</span>
                </div>
                <div className="text-xs">
                  <span className="text-purple-300/60">Outcome: </span>
                  <span className="text-white/50">{entry.outcome}</span>
                </div>
                {entry.diceRoll && (
                  <div className="text-xs text-yellow-300/50 font-mono">
                    Roll: {entry.diceRoll.roll} (d20) vs DC {entry.diceRoll.dc}
                    {' '}({entry.diceRoll.success ? 'Pass' : 'Fail'})
                  </div>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

// ─── Controls Panel ────────────────────────────────────────────────

function ControlsPanel({
  session,
  onPause,
  onResume,
  onSpeedChange,
}: {
  session: Session;
  onPause: () => void;
  onResume: () => void;
  onSpeedChange: (speed: number) => void;
}) {
  const speeds = [0.5, 1, 2, 4];

  return (
    <div className="flex-1 p-3 space-y-4">
      {/* Play/Pause */}
      <div>
        <div className="text-[10px] text-white/40 uppercase tracking-wider mb-2">Playback</div>
        <div className="flex gap-2">
          {session.deliberation.running ? (
            <button
              onClick={onPause}
              className="flex-1 py-2 rounded bg-amber-600/50 hover:bg-amber-500/50 text-white text-sm font-medium transition-colors"
            >
              ⏸ Pause
            </button>
          ) : (
            <button
              onClick={onResume}
              className="flex-1 py-2 rounded bg-emerald-600/50 hover:bg-emerald-500/50 text-white text-sm font-medium transition-colors"
            >
              ▶ Resume
            </button>
          )}
        </div>
      </div>

      {/* Speed */}
      <div>
        <div className="text-[10px] text-white/40 uppercase tracking-wider mb-2">Speed</div>
        <div className="flex gap-1">
          {speeds.map(s => (
            <button
              key={s}
              onClick={() => onSpeedChange(s)}
              className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                session.config.speed === s
                  ? 'bg-blue-600/50 text-white'
                  : 'bg-white/5 text-white/40 hover:text-white/60'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* Session info */}
      <div>
        <div className="text-[10px] text-white/40 uppercase tracking-wider mb-2">Session</div>
        <div className="space-y-1 text-xs text-white/50">
          <div>Genre: <span className="text-white/70">{session.genre}</span></div>
          <div>Consensus: <span className="text-white/70">{session.consensusThreshold}</span></div>
          <div>Scenes: <span className="text-white/70">{session.history.length + (session.currentScene ? 1 : 0)}</span></div>
          <div>Messages: <span className="text-white/70">{session.messages.length}</span></div>
        </div>
      </div>

      {/* Player stats overview */}
      <div>
        <div className="text-[10px] text-white/40 uppercase tracking-wider mb-2">Party</div>
        <div className="space-y-2">
          {session.players.map(p => (
            <div key={p.id} className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${p.type === 'ai' ? 'bg-purple-400' : 'bg-blue-400'}`} />
              <span className="text-xs text-white/60 flex-1">{p.name}</span>
              <span className="text-xs text-white/30">{p.hp}/{p.maxHp} HP</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
