'use client';

import { useEffect, useState } from 'react';
import { DiceRollData } from '@/types';

interface DiceRollProps {
  diceRoll: DiceRollData;
  playerName: string;
  onComplete?: () => void;
}

export default function DiceRoll({ diceRoll, playerName, onComplete }: DiceRollProps) {
  const [phase, setPhase] = useState<'rolling' | 'landed' | 'result' | 'done'>('rolling');
  const [displayNumber, setDisplayNumber] = useState(1);

  useEffect(() => {
    // Rolling animation: rapidly cycle through numbers
    let frame = 0;
    const rollInterval = setInterval(() => {
      setDisplayNumber(Math.floor(Math.random() * 20) + 1);
      frame++;
      if (frame > 15) {
        clearInterval(rollInterval);
        setDisplayNumber(diceRoll.roll);
        setPhase('landed');
      }
    }, 80);

    return () => clearInterval(rollInterval);
  }, [diceRoll.roll]);

  useEffect(() => {
    if (phase === 'landed') {
      const timer = setTimeout(() => setPhase('result'), 800);
      return () => clearTimeout(timer);
    }
    if (phase === 'result') {
      const timer = setTimeout(() => {
        setPhase('done');
        onComplete?.();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [phase, onComplete]);

  if (phase === 'done') return null;

  return (
    <div className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
      <div className={`
        flex flex-col items-center gap-2 transition-all duration-500
        ${phase === 'rolling' ? 'scale-100 opacity-100' : ''}
        ${phase === 'landed' ? 'scale-110 opacity-100' : ''}
        ${phase === 'result' ? 'scale-100 opacity-100' : ''}
      `}>
        {/* Dice */}
        <div className={`
          relative w-20 h-20 rounded-xl flex items-center justify-center
          transition-all duration-300
          ${phase === 'rolling'
            ? 'bg-white/20 backdrop-blur-md border-2 border-white/30 animate-bounce'
            : diceRoll.success
              ? 'bg-emerald-500/30 backdrop-blur-md border-2 border-emerald-400/50 shadow-lg shadow-emerald-500/20'
              : 'bg-red-500/30 backdrop-blur-md border-2 border-red-400/50 shadow-lg shadow-red-500/20'
          }
        `}>
          {/* Corner dots decoration */}
          <div className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-white/30" />
          <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white/30" />
          <div className="absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-white/30" />
          <div className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white/30" />

          <span className={`
            text-3xl font-black tabular-nums transition-all duration-200
            ${phase === 'rolling' ? 'text-white/80' : ''}
            ${phase !== 'rolling' && diceRoll.success ? 'text-emerald-300' : ''}
            ${phase !== 'rolling' && !diceRoll.success ? 'text-red-300' : ''}
          `}>
            {displayNumber}
          </span>
        </div>

        {/* Result breakdown */}
        {phase === 'result' && (
          <div className="flex flex-col items-center gap-1 animate-fadeIn">
            <div className="text-sm text-white/80 font-mono">
              <span className="text-white font-bold">{diceRoll.roll}</span>
              <span className="text-white/50"> + </span>
              <span className="text-blue-300">{diceRoll.modifier}</span>
              <span className="text-white/30 text-xs"> ({diceRoll.stat.toUpperCase()})</span>
              <span className="text-white/50"> = </span>
              <span className={`font-bold ${diceRoll.success ? 'text-emerald-300' : 'text-red-300'}`}>
                {diceRoll.total}
              </span>
              <span className="text-white/40"> vs DC </span>
              <span className="text-white/70">{diceRoll.dc}</span>
            </div>

            <div className={`
              text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full
              ${diceRoll.success
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                : 'bg-red-500/20 text-red-300 border border-red-400/30'
              }
            `}>
              {diceRoll.success ? 'Success' : 'Failure'}
            </div>

            <span className="text-[10px] text-white/40">{playerName}</span>
          </div>
        )}
      </div>
    </div>
  );
}
