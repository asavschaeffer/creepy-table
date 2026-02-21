'use client';

import { useEffect, useState } from 'react';

interface SpeechBubbleProps {
  content: string;
  playerName: string;
  position: 'top' | 'bottom' | 'left' | 'right';
  variant: 'speech' | 'thought' | 'action' | 'vote';
  isNew?: boolean;
  onFadeComplete?: () => void;
}

export default function SpeechBubble({
  content,
  playerName,
  position,
  variant,
  isNew = true,
  onFadeComplete,
}: SpeechBubbleProps) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    // Animate in
    const showTimer = setTimeout(() => setVisible(true), 50);

    // Auto-fade after duration
    const fadeTimer = setTimeout(() => {
      setFading(true);
      setTimeout(() => {
        onFadeComplete?.();
      }, 500);
    }, variant === 'thought' ? 6000 : 8000);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(fadeTimer);
    };
  }, [variant, onFadeComplete]);

  const bubbleStyles = getBubbleStyles(variant);
  const positionStyles = getPositionStyles(position);

  return (
    <div
      className={`absolute z-30 pointer-events-none transition-all duration-500 ${positionStyles}`}
      style={{
        opacity: visible && !fading ? 1 : 0,
        transform: visible && !fading
          ? 'scale(1) translateY(0)'
          : `scale(0.8) translateY(${position === 'top' ? '8px' : '-8px'})`,
      }}
    >
      {/* Bubble */}
      <div className={`relative max-w-[220px] px-3 py-2 rounded-xl text-sm leading-snug ${bubbleStyles}`}>
        {/* Player name tag */}
        <span className="block text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
          {playerName}
        </span>

        {/* Content with typewriter effect for new messages */}
        <TypewriterText text={content} animate={isNew && variant !== 'vote'} />

        {/* Tail */}
        <BubbleTail position={position} variant={variant} />
      </div>

      {/* Thought bubble dots */}
      {variant === 'thought' && (
        <ThoughtDots position={position} />
      )}
    </div>
  );
}

// ─── Typewriter Effect ─────────────────────────────────────────────

function TypewriterText({ text, animate }: { text: string; animate: boolean }) {
  const [displayText, setDisplayText] = useState(animate ? '' : text);

  useEffect(() => {
    if (!animate) {
      setDisplayText(text);
      return;
    }

    let i = 0;
    const interval = setInterval(() => {
      if (i <= text.length) {
        setDisplayText(text.slice(0, i));
        i++;
      } else {
        clearInterval(interval);
      }
    }, 20);

    return () => clearInterval(interval);
  }, [text, animate]);

  return <p className="m-0">{displayText}</p>;
}

// ─── Bubble Tail ───────────────────────────────────────────────────

function BubbleTail({ position, variant }: { position: string; variant: string }) {
  if (variant === 'thought') return null;

  const tailColor = variant === 'speech' ? 'border-white/90'
    : variant === 'vote' ? 'border-emerald-400/90'
    : 'border-amber-400/90';

  const positionClass = position === 'bottom' ? 'top-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-b-transparent'
    : position === 'top' ? 'bottom-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-t-transparent'
    : position === 'left' ? 'right-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-l-transparent'
    : 'left-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-r-transparent';

  return (
    <div
      className={`absolute w-0 h-0 border-[6px] ${tailColor} ${positionClass}`}
    />
  );
}

// ─── Thought Dots ──────────────────────────────────────────────────

function ThoughtDots({ position }: { position: string }) {
  const isBelow = position === 'top';
  const dotPositions = isBelow
    ? [{ bottom: '-8px', left: '50%' }, { bottom: '-16px', left: '48%' }, { bottom: '-22px', left: '52%' }]
    : [{ top: '-8px', left: '50%' }, { top: '-16px', left: '48%' }, { top: '-22px', left: '52%' }];

  return (
    <>
      {dotPositions.map((style, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white/20 backdrop-blur-sm"
          style={{
            ...style,
            width: `${6 - i * 1.5}px`,
            height: `${6 - i * 1.5}px`,
            animationDelay: `${i * 150}ms`,
          }}
        />
      ))}
    </>
  );
}

// ─── Style Helpers ─────────────────────────────────────────────────

function getBubbleStyles(variant: string): string {
  switch (variant) {
    case 'thought':
      return 'bg-white/10 backdrop-blur-md text-white/70 border border-white/10 italic rounded-[20px]';
    case 'speech':
      return 'bg-white/90 text-gray-900 shadow-lg shadow-black/20';
    case 'vote':
      return 'bg-emerald-500/20 backdrop-blur-md text-emerald-200 border border-emerald-400/30';
    case 'action':
      return 'bg-amber-500/20 backdrop-blur-md text-amber-200 border border-amber-400/30';
    default:
      return 'bg-white/90 text-gray-900';
  }
}

function getPositionStyles(position: string): string {
  switch (position) {
    case 'top': return '-top-4 left-1/2 -translate-x-1/2 -translate-y-full';
    case 'bottom': return '-bottom-4 left-1/2 -translate-x-1/2 translate-y-full';
    case 'left': return 'top-1/2 -left-4 -translate-y-1/2 -translate-x-full';
    case 'right': return 'top-1/2 -right-4 -translate-y-1/2 translate-x-full';
    default: return '-top-4 left-1/2 -translate-x-1/2 -translate-y-full';
  }
}
