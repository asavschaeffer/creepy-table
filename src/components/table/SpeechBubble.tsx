'use client';

import { useEffect, useState, useRef } from 'react';

interface PaginationProps {
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  label: string; // e.g. "2 / 4"
}

interface SpeechBubbleProps {
  content: string;
  playerName: string;
  position: 'top' | 'bottom' | 'left' | 'right';
  variant: 'speech' | 'thought' | 'action' | 'vote' | 'thinking' | 'error';
  isNew?: boolean;
  pagination?: PaginationProps;
  onFadeComplete?: () => void;
}

export default function SpeechBubble({
  content,
  playerName,
  position,
  variant,
  isNew = true,
  pagination,
  onFadeComplete,
}: SpeechBubbleProps) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const userBrowsing = useRef(false);

  useEffect(() => {
    const showTimer = setTimeout(() => setVisible(true), 50);

    const noAutoFade = variant === 'thinking' || variant === 'error';
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;

    if (!noAutoFade) {
      const duration = variant === 'thought' ? 12000 : variant === 'vote' ? 20000 : 15000;
      fadeTimer = setTimeout(() => {
        // Don't fade if user is actively browsing through messages
        if (userBrowsing.current) return;
        setFading(true);
        setTimeout(() => {
          onFadeComplete?.();
        }, 500);
      }, duration);
    }

    return () => {
      clearTimeout(showTimer);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [variant, onFadeComplete]);

  const bubbleStyles = getBubbleStyles(variant);
  const positionStyles = getPositionStyles(position);
  const hasPagination = pagination && (pagination.hasPrev || pagination.hasNext);

  return (
    <div
      className={`absolute z-30 transition-all duration-500 ${positionStyles} ${hasPagination ? 'pointer-events-auto' : 'pointer-events-none'}`}
      style={{
        opacity: visible && !fading ? 1 : 0,
        transform: visible && !fading
          ? 'scale(1) translateY(0)'
          : `scale(0.8) translateY(${position === 'top' ? '8px' : '-8px'})`,
      }}
    >
      {/* Bubble */}
      <div
        style={{ width: 'max-content', maxWidth: '400px' }}
        className={`relative px-3 py-2 rounded-xl text-sm leading-snug ${bubbleStyles}`}
      >
        {/* Player name tag */}
        <span className="block text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
          {playerName}
        </span>

        {/* Thinking indicator (animated dots) */}
        {variant === 'thinking' && <ThinkingDots />}

        {/* Error indicator */}
        {variant === 'error' && (
          <div className="flex items-center gap-1.5">
            <span className="text-red-400 text-base">✗</span>
            <span className="text-red-300/80 text-xs">{content || 'Provider failed'}</span>
          </div>
        )}

        {/* Content with typewriter effect for new messages */}
        {variant !== 'thinking' && variant !== 'error' && (
          <TypewriterText text={content} animate={isNew && variant !== 'vote'} />
        )}

        {/* Pagination arrows */}
        {hasPagination && (
          <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-current/10">
            <button
              onClick={(e) => {
                e.stopPropagation();
                userBrowsing.current = true;
                pagination.onPrev();
              }}
              disabled={!pagination.hasPrev}
              className="text-[11px] opacity-40 hover:opacity-80 disabled:opacity-15 disabled:cursor-default transition-opacity px-1"
            >
              ‹
            </button>
            <span className="text-[9px] opacity-30 font-mono">{pagination.label}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                userBrowsing.current = true;
                pagination.onNext();
              }}
              disabled={!pagination.hasNext}
              className="text-[11px] opacity-40 hover:opacity-80 disabled:opacity-15 disabled:cursor-default transition-opacity px-1"
            >
              ›
            </button>
          </div>
        )}

        {/* Tail */}
        <BubbleTail position={position} variant={variant} />
      </div>

      {/* Thought bubble dots */}
      {(variant === 'thought' || variant === 'thinking' || variant === 'error') && (
        <ThoughtDots position={position} />
      )}
    </div>
  );
}

// ─── Thinking Dots (animated loading) ──────────────────────────────

function ThinkingDots() {
  return (
    <div className="flex items-center gap-1 py-0.5">
      {[0, 1, 2].map(i => (
        <div
          key={i}
          className="w-2 h-2 rounded-full bg-white/40 animate-bounce"
          style={{ animationDelay: `${i * 200}ms`, animationDuration: '1s' }}
        />
      ))}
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
  if (variant === 'thought' || variant === 'thinking' || variant === 'error') return null;

  const tailColor = variant === 'speech' ? 'border-amber-50/90'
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
          className="absolute rounded-full bg-amber-200/20 backdrop-blur-sm"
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
      return 'bg-amber-950/40 backdrop-blur-md text-amber-100/70 border border-amber-700/20 italic rounded-[20px]';
    case 'thinking':
      return 'bg-amber-950/40 backdrop-blur-md text-amber-100/70 border border-amber-700/20 rounded-[20px]';
    case 'error':
      return 'bg-red-900/30 backdrop-blur-md text-red-200 border border-red-500/30 rounded-[20px]';
    case 'speech':
      return 'bg-amber-50/90 text-amber-950 shadow-lg shadow-black/20';
    case 'vote':
      return 'bg-emerald-500/20 backdrop-blur-md text-emerald-200 border border-emerald-400/30';
    case 'action':
      return 'bg-amber-500/20 backdrop-blur-md text-amber-200 border border-amber-400/30';
    default:
      return 'bg-amber-50/90 text-amber-950';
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
