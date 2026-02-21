'use client';

import { Scene as SceneType } from '@/types';

interface Props {
  scene: SceneType | null;
  genre: string;
  isLoading?: boolean;
}

export default function Scene({ scene, genre, isLoading }: Props) {
  const genreColors: Record<string, string> = {
    fantasy: 'from-amber-900/30 to-purple-900/30',
    'sci-fi': 'from-cyan-900/30 to-blue-900/30',
    corporate: 'from-slate-800/30 to-gray-900/30',
    historical: 'from-yellow-900/30 to-red-900/30',
    horror: 'from-red-900/30 to-gray-900/30',
  };

  const gradient = genreColors[genre] || 'from-gray-800/30 to-gray-900/30';

  return (
    <div className={`rounded-xl border border-white/10 bg-gradient-to-br ${gradient} p-6 backdrop-blur-sm`}>
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-white/50">
        The Scene
      </h2>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
          <span className="ml-3 text-white/60">Generating scene...</span>
        </div>
      ) : scene ? (
        <div className="space-y-4">
          <p className="text-lg leading-relaxed text-white/90 italic">
            &ldquo;{scene.description}&rdquo;
          </p>
          <div className="text-xs text-white/30">
            {new Date(scene.timestamp).toLocaleTimeString()}
          </div>
        </div>
      ) : (
        <p className="py-8 text-center text-white/40">
          No scene yet. Start the session to generate the opening scene.
        </p>
      )}
    </div>
  );
}
