'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/warcraftcn/button';
import { Card, CardContent } from '@/components/ui/warcraftcn/card';
import { Input } from '@/components/ui/warcraftcn/input';
import { Textarea } from '@/components/ui/warcraftcn/textarea';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/warcraftcn/dropdown-menu';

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
        <h1 className="font-[Cinzel] text-4xl font-bold text-white mb-2">The Council Table</h1>
        <p className="text-white/50">Step 1 of 2 — Configure your session</p>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div>
            <label className="font-[Cinzel] mb-1 block text-sm font-medium text-white/70">Session Name</label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., The Dragon's Hoard"
              className="w-full text-white placeholder-white/30"
            />
          </div>

          <div>
            <label className="font-[Cinzel] mb-1 block text-sm font-medium text-white/70">Genre</label>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => (
                <Button
                  key={g}
                  variant={genre === g ? undefined : "frame"}
                  className="text-sm px-3 py-1"
                  onClick={() => handleGenreChange(g)}
                >
                  {g}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <label className="font-[Cinzel] mb-1 block text-sm font-medium text-white/70">Setting / Premise</label>
            <Textarea
              value={setting}
              onChange={(e) => setSetting(e.target.value)}
              rows={3}
              className="text-white placeholder-white/30"
            />
          </div>

          <div>
            <label className="font-[Cinzel] mb-1 block text-sm font-medium text-white/70">Consensus Required</label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="frame" className="text-sm capitalize">{consensusThreshold}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setConsensusThreshold('majority')}>Majority</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setConsensusThreshold('two-thirds')}>Two-Thirds</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setConsensusThreshold('unanimous')}>Unanimous</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>

      <Button
        className="w-full text-lg py-3"
        disabled={!canProceed}
        onClick={() => onNext({ name: name.trim(), genre: genre.toLowerCase(), setting: setting.trim(), consensusThreshold })}
      >
        Next: Add Players →
      </Button>
    </div>
  );
}
