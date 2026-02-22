'use client';

import { useEffect, useState, useRef } from 'react';

interface NarrationOverlayProps {
  /** Current scene description — persistent until next scene */
  sceneText: string | null;
  /** Latest outcome narration — appears briefly then fades */
  outcomeText: string | null;
  /** Unique key to trigger re-animation on scene change */
  sceneId: string | null;
}

/**
 * Minimal translucent text overlay displayed above the table.
 * Shows scene descriptions and outcome narrations like subtitles.
 */
export default function NarrationOverlay({ sceneText, outcomeText, sceneId }: NarrationOverlayProps) {
  const [visibleScene, setVisibleScene] = useState(false);
  const [visibleOutcome, setVisibleOutcome] = useState(false);
  const outcomeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fade in scene text on scene change
  useEffect(() => {
    setVisibleScene(false);
    const timer = setTimeout(() => setVisibleScene(true), 100);
    return () => clearTimeout(timer);
  }, [sceneId]);

  // Show outcome briefly, then fade out
  useEffect(() => {
    if (!outcomeText) return;
    setVisibleOutcome(true);
    if (outcomeTimer.current) clearTimeout(outcomeTimer.current);
    outcomeTimer.current = setTimeout(() => setVisibleOutcome(false), 8000);
    return () => {
      if (outcomeTimer.current) clearTimeout(outcomeTimer.current);
    };
  }, [outcomeText]);

  const displayText = visibleOutcome && outcomeText ? outcomeText : sceneText;
  const isVisible = visibleOutcome ? visibleOutcome : visibleScene;

  if (!displayText) return null;

  return (
    <div
      className={`
        absolute inset-0 flex items-center justify-center z-10
        pointer-events-none
        transition-all duration-700 ease-out
        ${isVisible ? 'opacity-100' : 'opacity-0'}
      `}
    >
      <p className="max-w-[70%] px-4 py-2 text-[11px] text-white/70 text-center leading-relaxed italic">
        {displayText}
      </p>
    </div>
  );
}
