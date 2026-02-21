'use client';

import { useState, useEffect, useCallback, useReducer, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Session, GameMessage, DiceRollData } from '@/types';
import Table from '@/components/Table';
import Sidebar from '@/components/Sidebar';

// ─── State Management ──────────────────────────────────────────────

type SessionAction =
  | { type: 'SET_SESSION'; session: Session }
  | { type: 'ADD_MESSAGE'; message: GameMessage }
  | { type: 'SET_DICE_ROLL'; roll: DiceRollData; playerName: string }
  | { type: 'CLEAR_DICE_ROLL' }
  | { type: 'SET_ERROR'; error: string }
  | { type: 'CLEAR_ERROR' };

interface SessionState {
  session: Session | null;
  activeDiceRoll: { roll: DiceRollData; playerName: string } | null;
  error: string | null;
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
  });

  const [currentHumanId, setCurrentHumanId] = useState<string | null>(null);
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
        // Refetch full session on state updates to stay in sync
        const data = JSON.parse(event.data);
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

  // ─── Render ──────────────────────────────────────────────────────

  if (!state.session) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
        <div className="text-white/40 text-sm">Loading session...</div>
      </div>
    );
  }

  const { session, activeDiceRoll, error } = state;
  const humanPlayers = session.players.filter(p => p.type === 'human');

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 overflow-hidden">
      {/* Error banner */}
      {error && (
        <div className="bg-red-900/50 border-b border-red-500/30 px-4 py-2 flex items-center justify-between">
          <span className="text-red-200 text-sm">{error}</span>
          <button
            onClick={() => dispatch({ type: 'CLEAR_ERROR' })}
            className="text-red-300/50 hover:text-red-200 text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <header className="h-14 flex items-center justify-between px-4 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <h1 className="text-white/90 font-semibold text-sm">{session.name}</h1>
          <span className="text-[10px] bg-white/10 text-white/50 px-2 py-0.5 rounded-full uppercase">
            {session.genre}
          </span>
          <span className="text-[10px] text-white/30">
            {session.players.length} players
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Human player selector */}
          {humanPlayers.length > 0 && (
            <select
              value={currentHumanId || ''}
              onChange={(e) => setCurrentHumanId(e.target.value || null)}
              className="bg-white/5 border border-white/10 rounded text-xs text-white/60 px-2 py-1 appearance-none cursor-pointer"
            >
              <option value="">Observer mode</option>
              {humanPlayers.map(p => (
                <option key={p.id} value={p.id}>Playing as: {p.name}</option>
              ))}
            </select>
          )}

          {/* Start button */}
          {session.status === 'setup' && !started && (
            <button
              onClick={startGame}
              disabled={session.players.length < 2}
              className="px-4 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-sm text-white font-medium transition-all"
            >
              Start Game
            </button>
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
      <div className="flex-1 flex overflow-hidden">
        {/* Table area */}
        <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
          <Table
            session={session}
            activeDiceRoll={activeDiceRoll}
            onDiceRollComplete={() => dispatch({ type: 'CLEAR_DICE_ROLL' })}
            onPlayerClick={(id) => {
              // Could open player detail or focus
              console.log('Player clicked:', id);
            }}
          />
        </div>

        {/* Sidebar */}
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
  );
}
