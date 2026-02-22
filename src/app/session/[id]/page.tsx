'use client';

import { useState, useEffect, useCallback, useReducer, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Session, Player, GameMessage, DiceRollData, PlayerStatus } from '@/types';
import Table, { PhaseIndicator } from '@/components/Table';
import Sidebar, { PlaybackBar } from '@/components/Sidebar';
import PlayerInfoSidebar from '@/components/PlayerInfoSidebar';
import AddPlayerModal from '@/components/AddPlayerModal';
import { Button } from '@/components/ui/warcraftcn/button';
import { Badge } from '@/components/ui/warcraftcn/badge';
import { Skeleton } from '@/components/ui/warcraftcn/skeleton';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/warcraftcn/dropdown-menu';

// ─── State Management ──────────────────────────────────────────────

type SessionAction =
  | { type: 'SET_SESSION'; session: Session }
  | { type: 'ADD_MESSAGE'; message: GameMessage }
  | { type: 'SET_DICE_ROLL'; roll: DiceRollData; playerName: string }
  | { type: 'CLEAR_DICE_ROLL' }
  | { type: 'SET_ERROR'; error: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'SET_PLAYER_STATUS'; playerId: string; status: 'thinking' | 'speaking' | 'error' | 'idle' | 'passed'; error?: string; passedReason?: string }
  | { type: 'CLEAR_PLAYER_STATUS'; playerId: string }
  | { type: 'OCEAN_UPDATED'; playerId: string }
  | { type: 'CLEAR_OCEAN_UPDATE'; playerId: string };

interface SessionState {
  session: Session | null;
  activeDiceRoll: { roll: DiceRollData; playerName: string } | null;
  error: string | null;
  playerStatuses: Record<string, PlayerStatus>;
  /** playerId → timestamp of most recent OCEAN assessment */
  recentOceanUpdates: Record<string, number>;
}

function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'SET_SESSION':
      return { ...state, session: action.session, error: null };
    case 'ADD_MESSAGE':
      if (!state.session) return state;
      return {
        ...state,
        session: {
          ...state.session,
          messages: [...state.session.messages, action.message],
        },
      };
    case 'SET_DICE_ROLL':
      return { ...state, activeDiceRoll: { roll: action.roll, playerName: action.playerName } };
    case 'CLEAR_DICE_ROLL':
      return { ...state, activeDiceRoll: null };
    case 'SET_ERROR':
      return { ...state, error: action.error };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'SET_PLAYER_STATUS':
      return {
        ...state,
        playerStatuses: {
          ...state.playerStatuses,
          [action.playerId]: {
            status: action.status,
            error: action.error,
            passedReason: action.passedReason,
            timestamp: Date.now(),
          },
        },
      };
    case 'CLEAR_PLAYER_STATUS': {
      const { [action.playerId]: _, ...rest } = state.playerStatuses;
      return { ...state, playerStatuses: rest };
    }
    case 'OCEAN_UPDATED':
      return {
        ...state,
        recentOceanUpdates: {
          ...state.recentOceanUpdates,
          [action.playerId]: Date.now(),
        },
      };
    case 'CLEAR_OCEAN_UPDATE': {
      const { [action.playerId]: _, ...rest } = state.recentOceanUpdates;
      return { ...state, recentOceanUpdates: rest };
    }
    default:
      return state;
  }
}

// ─── Session Page ──────────────────────────────────────────────────

export default function SessionPage() {
  const params = useParams();
  const sessionId = params.id as string;

  const [state, dispatch] = useReducer(sessionReducer, {
    session: null,
    activeDiceRoll: null,
    error: null,
    playerStatuses: {},
    recentOceanUpdates: {},
  });

  const [currentHumanId, setCurrentHumanId] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [started, setStarted] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  // ─── Fetch initial session ───────────────────────────────────────

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/session?id=${sessionId}`);
      if (!res.ok) throw new Error('Session not found');
      const session: Session = await res.json();
      dispatch({ type: 'SET_SESSION', session });

      // Auto-select first human player
      if (!currentHumanId) {
        const human = session.players.find(p => p.type === 'human');
        if (human) setCurrentHumanId(human.id);
      }

      // If session is already active, mark as started
      if (session.status === 'active') setStarted(true);
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: err instanceof Error ? err.message : 'Failed to load session' });
    }
  }, [sessionId, currentHumanId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // ─── SSE Connection ──────────────────────────────────────────────

  useEffect(() => {
    if (!sessionId || !started) return;

    const es = new EventSource(`/api/stream?sessionId=${sessionId}`);
    eventSourceRef.current = es;

    es.addEventListener('message', (event) => {
      try {
        const message: GameMessage = JSON.parse(event.data);
        dispatch({ type: 'ADD_MESSAGE', message });
        // Clear thinking/speaking status when we get an actual message from a player
        if (message.playerId && (message.type === 'think' || message.type === 'speak' || message.type === 'vote')) {
          dispatch({ type: 'CLEAR_PLAYER_STATUS', playerId: message.playerId });
        }
      } catch {
        // ignore malformed events
      }
    });

    es.addEventListener('dice_roll', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.metadata?.kind === 'dice_roll') {
          dispatch({
            type: 'SET_DICE_ROLL',
            roll: data.metadata,
            playerName: data.playerName || 'Unknown',
          });
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('state_update', (event) => {
      try {
        const data = JSON.parse(event.data);
        // Track per-player thinking/error states
        if (data.currentPlayer && data.step) {
          if (data.step === 'thinking' || data.step === 'speaking') {
            dispatch({
              type: 'SET_PLAYER_STATUS',
              playerId: data.currentPlayer,
              status: data.step,
            });
          } else if (data.step === 'passed') {
            dispatch({
              type: 'SET_PLAYER_STATUS',
              playerId: data.currentPlayer,
              status: 'passed',
              passedReason: data.passedReason,
            });
            // Auto-clear passed indicator after 2 seconds
            setTimeout(() => {
              dispatch({ type: 'CLEAR_PLAYER_STATUS', playerId: data.currentPlayer });
            }, 2000);
          } else if (data.step === 'error') {
            dispatch({
              type: 'SET_PLAYER_STATUS',
              playerId: data.currentPlayer,
              status: 'error',
              error: data.error || 'Provider failed',
            });
          }
        }
        // Refetch full session on state updates to stay in sync
        if (data.status || data.phase) {
          fetchSession();
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('scene_start', () => {
      fetchSession();
    });

    es.addEventListener('consensus_reached', () => {
      fetchSession();
    });

    es.addEventListener('proposal_detected', () => {
      fetchSession();
    });

    es.addEventListener('ocean_update', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.playerId) {
          dispatch({ type: 'OCEAN_UPDATED', playerId: data.playerId });
          // Clear the "recently assessed" indicator after 4 seconds
          setTimeout(() => {
            dispatch({ type: 'CLEAR_OCEAN_UPDATE', playerId: data.playerId });
          }, 4000);
        }
      } catch {
        // ignore
      }
      fetchSession();
    });

    es.addEventListener('game_error', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.error) {
          dispatch({ type: 'SET_ERROR', error: data.error });
          fetchSession();
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('error', () => {
      // EventSource will auto-reconnect
    });

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [sessionId, started, fetchSession]);

  // Also poll periodically as a safety net for SSE gaps
  useEffect(() => {
    if (!started) return;
    const interval = setInterval(fetchSession, 5000);
    return () => clearInterval(interval);
  }, [started, fetchSession]);

  // ─── Actions ─────────────────────────────────────────────────────

  const startGame = async () => {
    try {
      await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, action: 'start' }),
      });
      setStarted(true);
      fetchSession();
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: err instanceof Error ? err.message : 'Failed to start game' });
    }
  };

  const sendMessage = async (content: string) => {
    if (!currentHumanId) return;
    try {
      await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          action: 'message',
          playerId: currentHumanId,
          content,
        }),
      });
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: err instanceof Error ? err.message : 'Failed to send message' });
    }
  };

  const vote = async (voteChoice: 'approve' | 'reject') => {
    if (!currentHumanId) return;
    try {
      await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          action: 'vote',
          playerId: currentHumanId,
          vote: voteChoice,
        }),
      });
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: err instanceof Error ? err.message : 'Failed to vote' });
    }
  };

  const pauseGame = async () => {
    await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, action: 'pause' }),
    });
    fetchSession();
  };

  const resumeGame = async () => {
    await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, action: 'resume' }),
    });
    fetchSession();
  };

  const setSpeed = async (speed: number) => {
    await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, action: 'speed', speed }),
    });
    fetchSession();
  };

  const addPlayer = async (player: Player) => {
    if (!state.session) return;
    try {
      await fetch('/api/session', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: sessionId,
          players: [...state.session.players, player],
        }),
      });
      fetchSession();
    } catch (err) {
      dispatch({ type: 'SET_ERROR', error: err instanceof Error ? err.message : 'Failed to add player' });
    }
  };

  // ─── Render ──────────────────────────────────────────────────────

  if (!state.session) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-[#12100a] via-[#1a1510] to-[#12100a]">
        <Skeleton faction="human" className="h-8 w-48" />
      </div>
    );
  }

  const { session, activeDiceRoll, error, playerStatuses, recentOceanUpdates } = state;
  const humanPlayers = session.players.filter(p => p.type === 'human');

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-[#12100a] via-[#1a1510] to-[#12100a] overflow-hidden">
      {/* Error banner */}
      {error && (
        <div className="bg-red-900/50 border-b border-red-500/30 px-4 py-2 flex items-center justify-between">
          <span className="text-red-200 text-sm">{error}</span>
          <Button variant="frame" className="text-xs px-2 py-0.5" onClick={() => dispatch({ type: 'CLEAR_ERROR' })}>✕</Button>
        </div>
      )}

      {/* Header */}
      <header className="h-14 flex items-center justify-between px-4 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <h1 className="text-white/90 font-semibold text-sm font-[Cinzel]">{session.name}</h1>
          <Badge variant="outline" size="sm">{session.genre}</Badge>
          <span className="text-[10px] text-white/30">
            {session.players.length} players
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Human player selector */}
          {humanPlayers.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="frame" className="text-xs px-2 py-1">
                  {currentHumanId ? `Playing as: ${humanPlayers.find(p => p.id === currentHumanId)?.name}` : 'Observer mode'}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setCurrentHumanId(null)}>Observer mode</DropdownMenuItem>
                {humanPlayers.map(p => (
                  <DropdownMenuItem key={p.id} onClick={() => setCurrentHumanId(p.id)}>Playing as: {p.name}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Start button */}
          {session.status === 'setup' && !started && (
            <Button className="text-sm" disabled={session.players.length < 2} onClick={startGame}>Start Game</Button>
          )}

          {/* Status indicator */}
          <div className={`w-2.5 h-2.5 rounded-full ${
            session.status === 'active' ? 'bg-green-400 animate-pulse'
            : session.status === 'paused' ? 'bg-yellow-400'
            : session.status === 'complete' ? 'bg-blue-400'
            : 'bg-white/20'
          }`} />
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Phase indicator — overlaid at top center */}
        {started && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30">
            <PhaseIndicator deliberation={session.deliberation} players={session.players} />
          </div>
        )}

        {/* Player info sidebar (left) — overlaid */}
        {selectedPlayerId && (
          <div className="absolute left-0 top-0 bottom-0 z-40">
            <PlayerInfoSidebar
              player={session.players.find(p => p.id === selectedPlayerId)!}
              messages={session.messages}
              notes={session.memory?.playerNotes?.[selectedPlayerId] || ''}
              relationships={(() => {
                const rels = session.memory?.relationships || {};
                const entries: { playerName: string; relationship: typeof rels[string] }[] = [];
                for (const other of session.players) {
                  if (other.id === selectedPlayerId) continue;
                  const key = [selectedPlayerId, other.id].sort().join('::');
                  if (rels[key]) {
                    entries.push({ playerName: other.name, relationship: rels[key] });
                  }
                }
                return entries;
              })()}
              onClose={() => setSelectedPlayerId(null)}
            />
          </div>
        )}

        {/* Table area — now fills full width */}
        <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
          <Table
            session={session}
            activeDiceRoll={activeDiceRoll}
            playerStatuses={playerStatuses}
            recentOceanUpdates={recentOceanUpdates}
            onDiceRollComplete={() => dispatch({ type: 'CLEAR_DICE_ROLL' })}
            onPlayerClick={(id) => {
              setSelectedPlayerId(prev => prev === id ? null : id);
            }}
            onAddPlayer={() => setShowAddPlayer(true)}
          />
        </div>

        {/* Sidebar (right) — overlaid */}
        <div className="absolute right-0 top-0 bottom-0 z-40">
          <Sidebar
            session={session}
            currentHumanId={currentHumanId}
            onSendMessage={sendMessage}
            onVote={vote}
            onPause={pauseGame}
            onResume={resumeGame}
            onSpeedChange={setSpeed}
          />
        </div>

      </div>

      {/* Playback bar — bottom center, outside main flex to avoid overflow clipping */}
      {(session.status === 'active' || session.status === 'paused') && (
        <PlaybackBar
          session={session}
          onPause={pauseGame}
          onResume={resumeGame}
          onSpeedChange={setSpeed}
        />
      )}

      {/* Add player modal */}
      {showAddPlayer && (
        <AddPlayerModal
          genre={session.genre}
          setting={session.setting}
          existingPlayers={session.players.map(p => ({ name: p.name, role: p.role }))}
          onAdd={addPlayer}
          onClose={() => setShowAddPlayer(false)}
        />
      )}
    </div>
  );
}
