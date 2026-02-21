'use client';

import { useState } from 'react';

export interface SessionConfig {
  name: string;
  genre: string;
  setting: string;
  consensusThreshold: 'unanimous' | 'majority' | 'two-thirds';
}

interface Props {
  onNext: (config: SessionConfig) => void;
}

const GENRES = ['Fantasy', 'Sci-Fi', 'Corporate', 'Historical', 'Horror', 'Modern', 'Custom'];

const GENRE_PRESETS: Record<string, string> = {
  Fantasy: 'A band of adventurers faces a perilous quest in a magical realm.',
  'Sci-Fi': 'A crew aboard a deep-space vessel encounters an anomaly that threatens the mission.',
  Corporate: 'A board of executives must navigate a critical business decision.',
  Historical: 'Key figures at a pivotal moment in history must choose their course.',
  Horror: 'A group of survivors must work together to escape a nightmarish situation.',
  Modern: 'A team of specialists confronts a complex real-world challenge.',
};

export default function SessionForm({ onNext }: Props) {
  const [name, setName] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [setting, setSetting] = useState(GENRE_PRESETS['Fantasy']);
  const [consensusThreshold, setConsensusThreshold] = useState<'unanimous' | 'majority' | 'two-thirds'>('majority');

  const handleGenreChange = (g: string) => {
    setGenre(g);
    if (GENRE_PRESETS[g]) setSetting(GENRE_PRESETS[g]);
  };

  const canProceed = name.trim() && setting.trim();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-white mb-2">The Council Table</h1>
        <p className="text-white/50">Step 1 of 2 — Configure your session</p>
      </div>

      <div className="space-y-4 rounded-xl border border-white/10 bg-black/40 p-6 backdrop-blur-sm">
        <div>
          <label className="mb-1 block text-sm font-medium text-white/70">Session Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., The Dragon's Hoard"
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-white placeholder-white/30 outline-none focus:ring-1 focus:ring-white/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-white/70">Genre</label>
          <div className="flex flex-wrap gap-2">
            {GENRES.map((g) => (
              <button
                key={g}
                onClick={() => handleGenreChange(g)}
                className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  genre === g
                    ? 'bg-white/20 text-white font-medium'
                    : 'bg-white/5 text-white/50 hover:bg-white/10'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-white/70">Setting / Premise</label>
          <textarea
            value={setting}
            onChange={(e) => setSetting(e.target.value)}
            rows={3}
            className="w-full resize-none rounded-lg bg-white/5 px-3 py-2 text-white placeholder-white/30 outline-none focus:ring-1 focus:ring-white/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-white/70">Consensus Required</label>
          <select
            value={consensusThreshold}
            onChange={(e) => setConsensusThreshold(e.target.value as 'unanimous' | 'majority' | 'two-thirds')}
            className="rounded-lg bg-white/5 px-3 py-2 text-white outline-none focus:ring-1 focus:ring-white/20"
          >
            <option value="majority">Majority</option>
            <option value="two-thirds">Two-Thirds</option>
            <option value="unanimous">Unanimous</option>
          </select>
        </div>
      </div>

      <button
        onClick={() => onNext({ name: name.trim(), genre: genre.toLowerCase(), setting: setting.trim(), consensusThreshold })}
        disabled={!canProceed}
        className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-3 text-lg font-semibold text-white hover:from-blue-500 hover:to-purple-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
      >
        Next: Add Players →
      </button>
    </div>
  );
}
