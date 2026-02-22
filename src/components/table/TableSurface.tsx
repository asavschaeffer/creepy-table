'use client';

import { ReactNode } from 'react';

interface TableSurfaceProps {
  genre: string;
  children: ReactNode;
}

// Dark wood surface
const TABLE_GRADIENT = 'radial-gradient(ellipse at 45% 45%, #3a2518 0%, #2a1a10 50%, #1a1008 100%)';

// Wooden rim — lighter edge
const TABLE_RIM = 'conic-gradient(from 0deg, #4a3020, #6a4830, #4a3020, #3a2010, #4a3020)';

export default function TableSurface({ children }: TableSurfaceProps) {
  const gradient = TABLE_GRADIENT;
  const rim = TABLE_RIM;

  return (
    <div className="relative w-full" style={{ paddingBottom: '65%' }}>
      {/* Table shadow on the ground */}
      <div
        className="absolute rounded-[50%] blur-2xl opacity-30"
        style={{
          inset: '10% 6% 2% 6%',
          background: 'rgba(0,0,0,0.6)',
        }}
      />

      {/* Wooden rim / edge — slightly larger than the felt */}
      <div
        className="absolute rounded-[50%]"
        style={{
          inset: '6% 4% 8% 4%',
          background: rim,
          boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.08), inset 0 -2px 6px rgba(0,0,0,0.4), 0 8px 24px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3)',
        }}
      />

      {/* Table felt surface */}
      <div
        className="absolute rounded-[50%] overflow-visible"
        style={{
          inset: '8% 6% 10% 6%',
          background: gradient,
          boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.4), inset 0 -1px 4px rgba(255,255,255,0.03)',
        }}
      >
        {/* Inner decorative ring */}
        <div
          className="absolute rounded-[50%] border border-white/[0.04]"
          style={{ inset: '8%' }}
        />

        {/* Subtle light reflection */}
        <div
          className="absolute inset-0 rounded-[50%] opacity-20"
          style={{
            background: 'radial-gradient(ellipse at 35% 30%, rgba(255,255,255,0.06) 0%, transparent 50%)',
          }}
        />

        {/* Content area */}
        {children}
      </div>

      {/* Ambient glow beneath */}
      <div
        className="absolute rounded-[50%] -z-10 blur-3xl opacity-8"
        style={{
          inset: '5% 3% 5% 3%',
          background: gradient,
        }}
      />
    </div>
  );
}
