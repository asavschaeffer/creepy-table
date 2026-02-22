'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import SessionForm, { SessionConfig } from '@/components/Setup/SessionForm';
import PlayerCreator from '@/components/Setup/PlayerCreator';
import AIPlayerCreator from '@/components/Setup/AIPlayerCreator';
import { Player } from '@/types';
import { Button } from '@/components/ui/warcraftcn/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/warcraftcn/card';
import { Badge } from '@/components/ui/warcraftcn/badge';
import { Skeleton } from '@/components/ui/warcraftcn/skeleton';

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

interface SessionSummary {
  id: string;
  name: string;
  genre: string;
  status: string;
  playerCount: number;
  sceneCount: number;
  players: { id: string; name: string; type: string; role: string }[];
}

function LoadScreen({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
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
    <main className="min-h-screen bg-gradient-to-b from-[#12100a] via-[#1a1510] to-[#12100a] flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-lg space-y-4">
        <div className="mb-6">
          <Button
            variant="frame"
            className="text-sm px-3 py-1"
            onClick={onBack}
          >
            ← Back
          </Button>
        </div>

        <h2 className="text-2xl font-bold text-white font-[Cinzel]">Load Session</h2>

        {sessions === null && !error && (
          <div className="flex justify-center py-12">
            <Skeleton faction="human" className="h-6 w-6" variant="circular" />
          </div>
        )}

        {error && (
          <p className="py-8 text-center text-red-400/70 text-sm">Failed to load sessions.</p>
        )}

        {sessions !== null && sessions.length === 0 && (
          <Card data-size="sm">
            <CardContent className="p-10 text-center">
              <p className="text-white/30 text-sm">No saved sessions yet.</p>
              <p className="mt-1 text-white/20 text-xs">Start a new game to create one.</p>
            </CardContent>
          </Card>
        )}

        {sessions !== null && sessions.length > 0 && (
          <div className="space-y-2">
            {sessions
              .slice()
              .sort((a, b) => b.sceneCount - a.sceneCount)
              .map((s) => (
                <div key={s.id} className="relative group/card">
                  <button
                    onClick={() => router.push(`/session/${s.id}`)}
                    className="w-full text-left"
                  >
                    <Card data-size="sm" className="cursor-pointer hover:brightness-110">
                      {/* Top row: genre icon + name + status */}
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl flex-none">{genreIcons[s.genre] ?? '🎲'}</span>
                          <span className="font-semibold text-white truncate">{s.name}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-none">
                          <Badge variant="outline" size="sm">{s.status}</Badge>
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
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-base border border-white/15 ${
                                  p.type === 'ai'
                                    ? 'bg-gradient-to-br from-[#1e3a5f] to-[#2d1b69]'
                                    : 'bg-gradient-to-br from-[#1a3a1a] to-[#2d3a1b]'
                                }`}
                              >
                                {playerEmoji(p as Player)}
                              </div>
                              <span className="text-[0.55rem] text-white/40 max-w-[2.2rem] overflow-hidden text-ellipsis whitespace-nowrap mt-0.5">
                                {p.name}
                              </span>
                            </div>
                          ))}
                          <span className="ml-1 text-xs text-white/25">
                            {s.sceneCount > 0 && `· ${s.sceneCount} scene${s.sceneCount !== 1 ? 's' : ''}`}
                          </span>
                        </div>
                      )}
                    </Card>
                  </button>

                  {/* Delete button — floats top-right, visible on hover */}
                  <div className="absolute top-3 right-3 opacity-0 group-hover/card:opacity-100 transition-opacity">
                    <Button
                      variant="frame"
                      className="text-xs px-2 py-1"
                      onClick={(e) => handleDelete(e, s.id)}
                      disabled={deletingId === s.id}
                      title="Delete session"
                    >
                      {deletingId === s.id ? '…' : '🗑'}
                    </Button>
                  </div>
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
    <main className="min-h-screen bg-gradient-to-b from-[#12100a] via-[#1a1510] to-[#12100a] flex flex-col items-center justify-center p-8">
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
        <h1 className="text-5xl font-bold text-white tracking-tight font-[Cinzel]">
          The Council Table
        </h1>
        <p className="text-white/40 text-lg max-w-md mx-auto leading-relaxed">
          A deliberation where humans and AI collaborate as equals.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
        <Button
          onClick={onNewGame}
          className="flex-1 py-4 text-base font-semibold"
        >
          New Game
        </Button>
        <Button
          variant="frame"
          onClick={onLoadGame}
          className="flex-1 py-4 text-base font-semibold"
        >
          Load Game
        </Button>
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
      <main className="min-h-screen bg-gradient-to-b from-[#12100a] via-[#1a1510] to-[#12100a] p-8">
        <div className="mb-6">
          <Button
            variant="frame"
            className="text-sm px-3 py-1"
            onClick={() => setScreen('landing')}
          >
            ← Back
          </Button>
        </div>
        <SessionForm onNext={handleNext} />
      </main>
    );
  }

  // Step 2: Player Roster
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#12100a] via-[#1a1510] to-[#12100a] p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-white mb-2 font-[Cinzel]">The Council Table</h1>
          <p className="text-white/50">
            Step 2 of 2 — Build your roster for{' '}
            <span className="text-white/80 italic">{config!.name}</span>
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Players</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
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
                          <Badge variant="outline" size="sm">{p.type === 'human' ? 'Human' : 'AI'}</Badge> &middot; {p.role}
                        </span>
                        {p.type === 'ai' && p.model && (
                          <span className="ml-1 text-xs text-purple-400/60">({p.model})</span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="frame"
                      className="text-xs px-2 py-1"
                      onClick={() => handleRemovePlayer(p.id)}
                    >
                      ✕
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {activeForm === 'none' && (
              <div className="flex gap-2">
                <Button
                  variant="frame"
                  className="flex-1 text-sm"
                  onClick={() => setActiveForm('human')}
                >
                  + Add Human Player
                </Button>
                <Button
                  variant="frame"
                  className="flex-1 text-sm"
                  onClick={() => setActiveForm('ai')}
                >
                  + Add AI Player
                </Button>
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
          </CardContent>
        </Card>

        <div className="flex items-center gap-4">
          <Button
            variant="frame"
            className="text-sm px-3 py-1"
            onClick={() => setStep(1)}
          >
            ← Back
          </Button>
          <Button
            onClick={handleStart}
            disabled={players.length < 2 || starting || activeForm !== 'none'}
            className="flex-1 text-lg py-3"
          >
            {starting ? 'Starting…' : `Start Session (${players.length} players)`}
          </Button>
        </div>
      </div>
    </main>
  );
}
