'use client';

import { Scene } from '@/types';
import { useEffect, useState } from 'react';

interface SceneCardProps {
  scene: Scene;
  genre: string;
  isTransitioning?: boolean;
}

const GENRE_COLORS: Record<string, string> = {
  fantasy: 'from-purple-900/40 to-indigo-900/40 border-purple-500/20',
  'sci-fi': 'from-cyan-900/40 to-blue-900/40 border-cyan-500/20',
  corporate: 'from-gray-800/40 to-slate-900/40 border-gray-500/20',
  historical: 'from-amber-900/40 to-orange-900/40 border-amber-500/20',
  horror: 'from-red-900/40 to-gray-900/40 border-red-500/20',
  modern: 'from-gray-800/40 to-blue-900/40 border-gray-400/20',
};

export default function SceneCard({ scene, genre, isTransitioning }: SceneCardProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
    const timer = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(timer);
  }, [scene.id]);

  const colorClass = GENRE_COLORS[genre.toLowerCase()] || GENRE_COLORS.fantasy;

  return (
    <div className={`
      absolute inset-0 flex items-center justify-center p-8
      transition-all duration-700
      ${visible && !isTransitioning ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}
    `}>
      <div className={`
        max-w-md w-full bg-gradient-to-br ${colorClass}
        backdrop-blur-md border rounded-2xl p-5 shadow-2xl shadow-black/30
      `}>
        {/* Scene number badge */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Scene {scene.sceneNumber}
          </span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {/* Scene description */}
        <p className="text-sm text-white/80 leading-relaxed">
          {scene.description}
        </p>
      </div>
    </div>
  );
}
