'use client';

import { Player } from '@/types';

interface Props {
  player: Player;
  onClose: () => void;
}

export default function PlayerDetail({ player, onClose }: Props) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/60 p-5 backdrop-blur-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white">{player.name}</h3>
          <span className="text-sm text-white/50">
            {player.type === 'ai' ? 'AI' : 'Human'} &middot; {player.role}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg px-3 py-1 text-white/50 hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </div>

      {player.personality && (
        <p className="mb-4 text-sm text-white/60 italic">&ldquo;{player.personality}&rdquo;</p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-4">
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">
            Stats
          </h4>
          <div className="space-y-1">
            {Object.entries(player.stats).map(([stat, value]) => (
              <div key={stat} className="flex items-center justify-between text-sm">
                <span className="capitalize text-white/70">{stat}</span>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-blue-400/60"
                      style={{ width: `${(value / 20) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right font-mono text-white/50">{value}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">
            Inventory
          </h4>
          {player.inventory.length > 0 ? (
            <ul className="space-y-1">
              {player.inventory.map((item, i) => (
                <li key={i} className="text-sm text-white/70">
                  &bull; {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-white/30 italic">Empty</p>
          )}
        </div>
      </div>

      {player.type === 'ai' && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">
            Current Reasoning
          </h4>
          <div className="rounded-lg bg-white/5 p-3">
            {player.currentReasoning ? (
              <p className="text-sm leading-relaxed text-white/70 italic">
                &ldquo;{player.currentReasoning}&rdquo;
              </p>
            ) : (
              <p className="text-sm text-white/30 animate-pulse">Thinking...</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
