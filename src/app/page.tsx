'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import SessionForm, { SessionConfig } from '@/components/Setup/SessionForm';
import PlayerCreator from '@/components/Setup/PlayerCreator';
import AIPlayerCreator from '@/components/Setup/AIPlayerCreator';
import { Player, Session } from '@/types';

type PlayerForm = 'none' | 'human' | 'ai';
type Screen = 'landing' | 'setup' | 'load';

const genreIcons: Record<string, string> = {
  fantasy: '🏰',
  'sci-fi': '🚀',
  corporate: '🏢',
  historical: '⚔️',
  horror: '💀',
};

const statusColors: Record<string, string> = {
  setup: 'text-yellow-400/70',
  active: 'text-green-400/70',
  paused: 'text-blue-400/70',
  complete: 'text-white/30',
};

function playerEmoji(player: Player): string {
  if (player.type === 'human') return '🧑';
  const role = player.role?.toLowerCase() ?? '';
  if (role.includes('wizard') || role.includes('mage')) return '🧙';
  if (role.includes('warrior') || role.includes('fighter')) return '⚔️';
  if (role.includes('rogue') || role.includes('thief')) return '🗡️';
  if (role.includes('healer') || role.includes('cleric')) return '✨';
  if (role.includes('ranger')) return '🏹';
  if (role.includes('bard')) return '🎵';
  if (role.includes('captain') || role.includes('commander')) return '🎖️';
  if (role.includes('scientist') || role.includes('tech')) return '🔬';
  if (role.includes('detective') || role.includes('investigator')) return '🔍';
  return '🤖';
}

function LoadScreen({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSessions = () =>
    fetch('/api/session')
      .then((r) => r.json())
      .then(setSessions)
      .catch(() => setError(true));

  useEffect(() => { loadSessions(); }, []);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    await fetch(`/api/session?id=${id}`, { method: 'DELETE' });
    setSessions((prev) => prev?.filter((s) => s.id !== id) ?? prev);
    setDeletingId(null);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-lg space-y-4">
        <div className="mb-6">
          <button
            onClick={onBack}
            className="text-sm text-white/40 hover:text-white/70 underline underline-offset-2"
          >
            ← Back
          </button>
        </div>

        <h2 className="text-2xl font-bold text-white">Load Session</h2>

        {sessions === null && !error && (
          <div className="flex justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-white/70" />
          </div>
        )}

        {error && (
          <p className="py-8 text-center text-red-400/70 text-sm">Failed to load sessions.</p>
        )}

        {sessions !== null && sessions.length === 0 && (
          <div className="rounded-xl border border-white/10 bg-black/30 p-10 text-center">
            <p className="text-white/30 text-sm">No saved sessions yet.</p>
            <p className="mt-1 text-white/20 text-xs">Start a new game to create one.</p>
          </div>
        )}

        {sessions !== null && sessions.length > 0 && (
          <div className="space-y-2">
            {sessions
              .slice()
              .sort((a, b) => (b.history.length + b.councilLog.length) - (a.history.length + a.councilLog.length))
              .map((s) => (
                <div key={s.id} className="relative group/card">
                  <button
                    onClick={() => router.push(`/session/${s.id}`)}
                    className="w-full rounded-xl border border-white/10 bg-black/30 hover:bg-white/5 hover:border-white/20 p-4 text-left transition-all"
                  >
                    {/* Top row: genre icon + name + status */}
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xl flex-none">{genreIcons[s.genre] ?? '🎲'}</span>
                        <span className="font-semibold text-white truncate">{s.name}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-none">
                        <span className={`text-xs font-medium capitalize ${statusColors[s.status] ?? 'text-white/30'}`}>
                          {s.status}
                        </span>
                        {/* spacer so delete button doesn't overlap status text */}
                        <span className="w-5" />
                      </div>
                    </div>

                    {/* Player avatars row */}
                    {s.players.length > 0 && (
                      <div className="flex items-center gap-1.5 mb-2">
                        {s.players.map((p) => (
                          <div
                            key={p.id}
                            title={`${p.name} (${p.type === 'human' ? 'Human' : 'AI'} · ${p.role})`}
                            className="flex flex-col items-center"
                          >
                            <div
                              style={{
                                width: '2rem',
                                height: '2rem',
                                borderRadius: '50%',
                                background:
                                  p.type === 'ai'
                                    ? 'linear-gradient(135deg, #1e3a5f, #2d1b69)'
                                    : 'linear-gradient(135deg, #1a3a1a, #2d3a1b)',
                                border: '1.5px solid rgba(255,255,255,0.14)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1rem',
                              }}
                            >
                              {playerEmoji(p)}
                            </div>
                            <span
                              style={{
                                fontSize: '0.55rem',
                                color: 'rgba(255,255,255,0.4)',
                                maxWidth: '2.2rem',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                marginTop: '2px',
                              }}
                            >
                              {p.name}
                            </span>
                          </div>
                        ))}
                        <span className="ml-1 text-xs text-white/25">
                          {s.history.length > 0 && `· ${s.history.length} scene${s.history.length !== 1 ? 's' : ''}`}
                        </span>
                      </div>
                    )}

                    {/* Scene snippet */}
                    {s.currentScene && (
                      <p className="text-xs text-white/30 italic line-clamp-2">
                        {s.currentScene.description}
                      </p>
                    )}
                  </button>

                  {/* Delete button — floats top-right, visible on hover */}
                  <button
                    onClick={(e) => handleDelete(e, s.id)}
                    disabled={deletingId === s.id}
                    title="Delete session"
                    className="absolute top-3 right-3 opacity-0 group-hover/card:opacity-100 transition-opacity rounded-md px-2 py-1 text-xs text-white/30 hover:text-red-400 hover:bg-red-900/20 disabled:opacity-30"
                  >
                    {deletingId === s.id ? '…' : '🗑'}
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    </main>
  );
}

function LandingScreen({
  onNewGame,
  onLoadGame,
}: {
  onNewGame: () => void;
  onLoadGame: () => void;
}) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 flex flex-col items-center justify-center p-8">
      {/* Decorative table ring */}
      <div className="relative mb-12 flex items-center justify-center">
        <div
          style={{
            width: '9rem',
            height: '9rem',
            borderRadius: '50%',
            border: '2px solid rgba(255,255,255,0.08)',
            background: 'radial-gradient(ellipse at center, #1a1230 0%, #0a0818 60%, #020208 100%)',
            boxShadow: '0 0 60px rgba(80,40,160,0.15), inset 0 0 40px rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: '3rem' }}>🪄</span>
        </div>
        {/* Orbit dots */}
        {[0, 60, 120, 180, 240, 300].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const r = 68;
          return (
            <div
              key={deg}
              style={{
                position: 'absolute',
                left: `calc(50% + ${r * Math.cos(rad)}px - 4px)`,
                top: `calc(50% + ${r * Math.sin(rad)}px - 4px)`,
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            />
          );
        })}
      </div>

      <div className="text-center mb-10 space-y-3">
        <h1 className="text-5xl font-bold text-white tracking-tight">
          The Council Table
        </h1>
        <p className="text-white/40 text-lg max-w-md mx-auto leading-relaxed">
          A deliberation where humans and AI collaborate as equals.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
        <button
          onClick={onNewGame}
          className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-4 text-base font-semibold text-white hover:from-blue-500 hover:to-purple-500 transition-all shadow-lg shadow-purple-900/30"
        >
          New Game
        </button>
        <button
          onClick={onLoadGame}
          className="flex-1 rounded-xl border border-white/15 bg-white/5 py-4 text-base font-semibold text-white/80 hover:bg-white/10 hover:border-white/25 transition-all"
        >
          Load Game
        </button>
      </div>
    </main>
  );
}

export default function Home() {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>('landing');
  const [step, setStep] = useState<1 | 2>(1);
  const [config, setConfig] = useState<SessionConfig | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [activeForm, setActiveForm] = useState<PlayerForm>('none');
  const [starting, setStarting] = useState(false);

  const handleNext = (sessionConfig: SessionConfig) => {
    setConfig(sessionConfig);
    setStep(2);
  };

  const handleAddPlayer = (player: Player) => {
    setPlayers((prev) => [...prev, player]);
    setActiveForm('none');
  };

  const handleRemovePlayer = (id: string) => {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
  };

  const handleStart = async () => {
    if (!config || players.length < 2) return;
    setStarting(true);

    const res = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...config, players }),
    });

    const session = await res.json();
    router.push(`/session/${session.id}`);
  };

  if (screen === 'landing') {
    return (
      <LandingScreen
        onNewGame={() => setScreen('setup')}
        onLoadGame={() => setScreen('load')}
      />
    );
  }

  if (screen === 'load') {
    return <LoadScreen onBack={() => setScreen('landing')} />;
  }

  // screen === 'setup'
  if (step === 1) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 p-8">
        <div className="mb-6">
          <button
            onClick={() => setScreen('landing')}
            className="text-sm text-white/40 hover:text-white/70 underline underline-offset-2"
          >
            ← Back
          </button>
        </div>
        <SessionForm onNext={handleNext} />
      </main>
    );
  }

  // Step 2: Player Roster
  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-white mb-2">The Council Table</h1>
          <p className="text-white/50">
            Step 2 of 2 — Build your roster for{' '}
            <span className="text-white/80 italic">{config!.name}</span>
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/40 p-6 backdrop-blur-sm space-y-4">
          <h2 className="text-lg font-semibold text-white">Players</h2>

          {players.length === 0 && activeForm === 'none' && (
            <p className="text-sm text-white/30 italic">No players yet. Add at least 2 to start.</p>
          )}

          {players.length > 0 && (
            <div className="space-y-2">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-2"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg">{p.type === 'human' ? '👤' : '🤖'}</span>
                    <div>
                      <span className="font-medium text-white">{p.name}</span>
                      <span className="ml-2 text-sm text-white/40">
                        {p.type === 'human' ? 'Human' : 'AI'} &middot; {p.role}
                      </span>
                      {p.type === 'ai' && p.model && (
                        <span className="ml-1 text-xs text-purple-400/60">({p.model})</span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemovePlayer(p.id)}
                    className="text-white/30 hover:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeForm === 'none' && (
            <div className="flex gap-2">
              <button
                onClick={() => setActiveForm('human')}
                className="flex-1 rounded-lg bg-blue-600/20 py-2 text-sm font-medium text-blue-400 hover:bg-blue-600/30 border border-blue-600/30"
              >
                + Add Human Player
              </button>
              <button
                onClick={() => setActiveForm('ai')}
                className="flex-1 rounded-lg bg-purple-600/20 py-2 text-sm font-medium text-purple-400 hover:bg-purple-600/30 border border-purple-600/30"
              >
                + Add AI Player
              </button>
            </div>
          )}

          {activeForm === 'human' && (
            <PlayerCreator
              onAdd={handleAddPlayer}
              onCancel={() => setActiveForm('none')}
            />
          )}

          {activeForm === 'ai' && (
            <AIPlayerCreator
              genre={config!.genre}
              setting={config!.setting}
              existingPlayers={players.map((p) => ({ name: p.name, role: p.role }))}
              onAdd={handleAddPlayer}
              onCancel={() => setActiveForm('none')}
            />
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setStep(1)}
            className="text-sm text-white/40 hover:text-white/70 underline underline-offset-2"
          >
            ← Back
          </button>
          <button
            onClick={handleStart}
            disabled={players.length < 2 || starting || activeForm !== 'none'}
            className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-3 text-lg font-semibold text-white hover:from-blue-500 hover:to-purple-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            {starting ? 'Starting…' : `Start Session (${players.length} players)`}
          </button>
        </div>
      </div>
    </main>
  );
}
