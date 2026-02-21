'use client';

import { ReactNode } from 'react';

interface TableSurfaceProps {
  genre: string;
  children: ReactNode;
}

const GENRE_GRADIENTS: Record<string, string> = {
  fantasy: 'radial-gradient(ellipse at center, #2d1b4e 0%, #1a1033 40%, #0f0a1a 100%)',
  'sci-fi': 'radial-gradient(ellipse at center, #0a2a3a 0%, #051520 40%, #020a10 100%)',
  corporate: 'radial-gradient(ellipse at center, #1a1a2e 0%, #111122 40%, #0a0a15 100%)',
  historical: 'radial-gradient(ellipse at center, #2a1a0a 0%, #1a1005 40%, #0f0a05 100%)',
  horror: 'radial-gradient(ellipse at center, #2a0a0a 0%, #1a0505 40%, #0f0505 100%)',
  modern: 'radial-gradient(ellipse at center, #1a1a2e 0%, #111122 40%, #0a0a15 100%)',
  custom: 'radial-gradient(ellipse at center, #1a1a2e 0%, #111122 40%, #0a0a15 100%)',
};

export default function TableSurface({ genre, children }: TableSurfaceProps) {
  const gradient = GENRE_GRADIENTS[genre.toLowerCase()] || GENRE_GRADIENTS.fantasy;

  return (
    <div className="relative w-full" style={{ paddingBottom: '100%' }}>
      {/* Table surface */}
      <div
        className="absolute inset-[8%] rounded-[50%] border border-white/10 shadow-2xl shadow-black/50 overflow-visible"
        style={{ background: gradient }}
      >
        {/* Inner glow ring */}
        <div className="absolute inset-0 rounded-[50%] border border-white/5" />

        {/* Subtle table texture */}
        <div
          className="absolute inset-0 rounded-[50%] opacity-30"
          style={{
            background: 'radial-gradient(circle at 40% 40%, rgba(255,255,255,0.05) 0%, transparent 50%)',
          }}
        />

        {/* Content area */}
        {children}
      </div>

      {/* Ambient glow beneath the table */}
      <div
        className="absolute inset-[5%] rounded-[50%] -z-10 blur-3xl opacity-10"
        style={{ background: gradient }}
      />
    </div>
  );
}
