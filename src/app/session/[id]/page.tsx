'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Session, HistoryEntry } from '@/types';
import Table from '@/components/Table';
import CouncilLog from '@/components/CouncilLog';
import Proposal from '@/components/Proposal';

function HistoryAccordion({ history }: { history: HistoryEntry[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-white/10">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2 text-xs font-semibold uppercase tracking-widest text-white/40 hover:text-white/60"
      >
        <span>History ({history.length})</span>
        <span>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="max-h-36 overflow-y-auto px-4 pb-3 space-y-2">
          {history.map((entry, i) => (
            <div key={i} className="border-l-2 border-white/10 pl-3 text-xs">
              <div className="text-white/60 italic truncate">{entry.proposal}</div>
              <div className="text-green-400/60">{entry.outcome}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SessionPage() {
  const params = useParams();
  const sessionId = params.id as string;

  const [session, setSession] = useState<Session | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [currentHumanId, setCurrentHumanId] = useState<string | null>(null);
  const [sceneLoading, setSceneLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thinkingPlayerIds, setThinkingPlayerIds] = useState<Set<string>>(new Set());
  const [speechBubbles, setSpeechBubbles] = useState<Map<string, string>>(new Map());
  const prevLogLengthRef = useRef(0);
  const bubbleTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch('/api/session');
      const sessions: Session[] = await res.json();
      const found = sessions.find((s) => s.id === sessionId);
      if (found) {
        setSession(found);
        if (!currentHumanId) {
          const firstHuman = found.players.find((p) => p.type === 'human');
          if (firstHuman) setCurrentHumanId(firstHuman.id);
        }
      }
    } catch {
      setError('Failed to load session');
    }
  }, [sessionId, currentHumanId]);

  useEffect(() => {
    fetchSession();
    const interval = setInterval(fetchSession, 2000);
    return () => clearInterval(interval);
  }, [fetchSession]);

  // Detect new council log messages and show speech bubbles above avatars
  useEffect(() => {
    if (!session) return;
    const newMessages = session.councilLog.slice(prevLogLengthRef.current);
    prevLogLengthRef.current = session.councilLog.length;
    if (newMessages.length === 0) return;

    setSpeechBubbles((prev) => {
      const next = new Map(prev);
      newMessages.forEach((msg) => next.set(msg.playerId, msg.content));
      return next;
    });

    newMessages.forEach((msg) => {
      const existing = bubbleTimersRef.current.get(msg.playerId);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        setSpeechBubbles((prev) => {
          const next = new Map(prev);
          next.delete(msg.playerId);
          return next;
        });
        bubbleTimersRef.current.delete(msg.playerId);
      }, 5000);
      bubbleTimersRef.current.set(msg.playerId, timer);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.councilLog.length]);

  const startSession = async () => {
    setSceneLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `Scene generation failed (${res.status})`);
        return;
      }
      setSession(data);
      triggerAIActions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
    } finally {
      setSceneLoading(false);
    }
  };

  const triggerAIActions = async () => {
    if (!session) return;
    const aiPlayers = session.players.filter((p) => p.type === 'ai');
    setThinkingPlayerIds(new Set(aiPlayers.map((p) => p.id)));
    for (const player of aiPlayers) {
      const reasonRes = await fetch('/api/reasoning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, playerId: player.id, action: 'reason' }),
      });
      if (!reasonRes.ok) {
        const d = await reasonRes.json();
        console.error('Reasoning error:', d.error);
      }

      const speakRes = await fetch('/api/reasoning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, playerId: player.id, action: 'speak' }),
      });
      if (!speakRes.ok) {
        const d = await speakRes.json();
        console.error('Speech error:', d.error);
      }

      setThinkingPlayerIds((prev) => {
        const next = new Set(prev);
        next.delete(player.id);
        return next;
      });
    }
    fetchSession();
  };

  const respondToChat = useCallback(async (activeSession: Session) => {
    const aiPlayers = activeSession.players.filter((p) => p.type === 'ai');
    if (aiPlayers.length === 0) return;

    const respondent = aiPlayers[Math.floor(Math.random() * aiPlayers.length)];

    setThinkingPlayerIds((prev) => new Set(prev).add(respondent.id));

    await fetch('/api/reasoning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: activeSession.id, playerId: respondent.id, action: 'speak' }),
    });

    setThinkingPlayerIds((prev) => {
      const next = new Set(prev);
      next.delete(respondent.id);
      return next;
    });

    fetchSession();
  }, [fetchSession]);

  const handleSendMessage = async (content: string) => {
    if (!session || !currentHumanId) return;
    const player = session.players.find((p) => p.id === currentHumanId);
    if (!player) return;

    const msg = {
      id: `msg-${Date.now()}`,
      playerId: currentHumanId,
      playerName: player.name,
      content,
      timestamp: Date.now(),
    };

    const updated = { ...session, councilLog: [...session.councilLog, msg] };
    await fetch('/api/session', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    setSession(updated);

    // Trigger one AI to respond to the message
    if (session.status === 'active') respondToChat(updated);
  };

  const handlePropose = async (action: string) => {
    if (!currentHumanId) return;
    const res = await fetch('/api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, playerId: currentHumanId, action }),
    });
    const updated = await res.json();
    setSession(updated);
  };

  const handleVote = async (vote: 'approve' | 'reject' | 'modify') => {
    if (!currentHumanId) return;
    const res = await fetch('/api/vote', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, playerId: currentHumanId, vote }),
    });
    const updated = await res.json();
    setSession(updated);
  };

  const handleAdvanceScene = async () => {
    if (!session?.currentProposal) return;
    setSceneLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          approvedAction: session.currentProposal.action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `Scene generation failed (${res.status})`);
        return;
      }
      data.currentProposal = null;
      await fetch('/api/session', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      setSession(data);
      triggerAIActions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to advance scene');
    } finally {
      setSceneLoading(false);
    }
  };

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
      </div>
    );
  }

  const isActive = session.status === 'active';
  const showProposalResetNeeded = session.currentProposal?.status === 'rejected';

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950">
      {error && (
        <div className="flex items-center justify-between bg-red-900/60 border-b border-red-700/50 px-6 py-2 text-sm text-red-200 flex-none">
          <span>
            <span className="font-semibold">Error:</span> {error}
          </span>
          <button onClick={() => setError(null)} className="ml-4 text-red-400 hover:text-red-200">
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <header className="h-14 flex-none border-b border-white/10 px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold text-white">{session.name}</h1>
          <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs text-white/50 capitalize">
            {session.genre}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs text-white/50">
            {session.players.length} players
          </span>
          <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs text-white/50 capitalize">
            {session.consensusThreshold}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {currentHumanId && (
            <select
              value={currentHumanId}
              onChange={(e) => setCurrentHumanId(e.target.value)}
              className="rounded-lg bg-white/5 px-3 py-1 text-sm text-white outline-none"
            >
              {session.players
                .filter((p) => p.type === 'human')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    Playing as: {p.name}
                  </option>
                ))}
            </select>
          )}
          {!isActive && (
            <button
              onClick={startSession}
              disabled={sceneLoading}
              className="rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-1.5 text-sm font-medium text-white hover:from-blue-500 hover:to-purple-500 disabled:opacity-50"
            >
              {sceneLoading ? 'Generating...' : 'Start Session'}
            </button>
          )}
          <span
            className={`h-2 w-2 rounded-full ${isActive ? 'bg-green-400' : 'bg-yellow-400'}`}
          />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Table column */}
        <div className="flex-1 flex items-center justify-center p-6 overflow-hidden">
          <div className="w-full max-w-2xl aspect-square">
            <Table
              players={session.players}
              scene={session.currentScene}
              selectedPlayerId={selectedPlayerId}
              onSelectPlayer={setSelectedPlayerId}
              proposal={session.currentProposal}
              isLoading={sceneLoading}
              genre={session.genre}
              thinkingPlayerIds={thinkingPlayerIds}
              speechBubbles={speechBubbles}
            />
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="w-80 flex-none border-l border-white/10 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-hidden">
            <CouncilLog
              messages={session.councilLog}
              players={session.players}
              onSendMessage={handleSendMessage}
              disabled={!isActive}
            />
          </div>

          {session.history.length > 0 && (
            <HistoryAccordion history={session.history} />
          )}

          <div className="flex-none border-t border-white/10">
            {showProposalResetNeeded ? (
              <div className="space-y-2 p-3">
                <Proposal
                  proposal={session.currentProposal}
                  players={session.players}
                  currentHumanId={currentHumanId}
                  onPropose={handlePropose}
                  onVote={handleVote}
                  onAdvanceScene={handleAdvanceScene}
                  disabled={!isActive}
                />
                <button
                  onClick={async () => {
                    const updated = { ...session, currentProposal: null };
                    await fetch('/api/session', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(updated),
                    });
                    setSession(updated);
                  }}
                  className="w-full rounded-lg bg-white/10 py-2 text-sm text-white/70 hover:bg-white/20"
                >
                  Clear & Make New Proposal
                </button>
              </div>
            ) : (
              <Proposal
                proposal={session.currentProposal}
                players={session.players}
                currentHumanId={currentHumanId}
                onPropose={handlePropose}
                onVote={handleVote}
                onAdvanceScene={handleAdvanceScene}
                disabled={!isActive}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
