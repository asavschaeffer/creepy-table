'use client';

import { Player, Proposal, Scene as SceneType } from '@/types';

interface Props {
  players: Player[];
  scene: SceneType | null;
  selectedPlayerId: string | null;
  onSelectPlayer: (id: string | null) => void;
  proposal: Proposal | null;
  isLoading: boolean;
  genre: string;
  thinkingPlayerIds?: Set<string>;
  speechBubbles?: Map<string, string>;
}

function playerPosition(i: number, n: number, radiusPct = 44) {
  const angle = -Math.PI / 2 + (i / Math.max(n, 1)) * 2 * Math.PI;
  return {
    left: 50 + radiusPct * Math.cos(angle),
    top: 50 + radiusPct * Math.sin(angle),
    angle,
  };
}

const genreGradients: Record<string, string> = {
  fantasy: 'radial-gradient(ellipse at center, #5c3d11 0%, #3b1f05 60%, #1a0e00 100%)',
  'sci-fi': 'radial-gradient(ellipse at center, #0a3340 0%, #061f2a 60%, #020d12 100%)',
  corporate: 'radial-gradient(ellipse at center, #2d3748 0%, #1a202c 60%, #0d1117 100%)',
  historical: 'radial-gradient(ellipse at center, #6b4c00 0%, #3d2c00 60%, #1a1200 100%)',
  horror: 'radial-gradient(ellipse at center, #3d0000 0%, #1a0000 60%, #0d0000 100%)',
};

function getVoteBadge(vote: 'approve' | 'reject' | 'pending' | 'modify' | undefined) {
  if (vote === 'approve') return { symbol: '✓', color: '#4ade80' };
  if (vote === 'reject') return { symbol: '✗', color: '#f87171' };
  if (vote === 'modify') return { symbol: '~', color: '#facc15' };
  return null;
}

function getPlayerEmoji(player: Player): string {
  if (player.type === 'human') return '🧑';
  const role = player.role?.toLowerCase() ?? '';
  if (role.includes('wizard') || role.includes('mage')) return '🧙';
  if (role.includes('warrior') || role.includes('fighter')) return '⚔️';
  if (role.includes('rogue') || role.includes('thief')) return '🗡️';
  if (role.includes('healer') || role.includes('cleric')) return '✨';
  if (role.includes('ranger')) return '🏹';
  if (role.includes('bard')) return '🎵';
  if (role.includes('captain') || role.includes('commander')) return '🎖️';
  if (role.includes('scientist') || role.includes('tech')) return '🔬';
  if (role.includes('detective') || role.includes('investigator')) return '🔍';
  return '🤖';
}

interface PopoverProps {
  player: Player;
  left: number;
  top: number;
  onClose: () => void;
}

function PlayerPopover({ player, left, top, onClose }: PopoverProps) {
  const isRightHalf = left > 50;
  const isTopHalf = top < 50;

  const translateX = isRightHalf ? 'calc(-100% - 8px)' : '8px';
  const translateY = isTopHalf ? '8px' : 'calc(-100% - 8px)';

  return (
    <div
      style={{
        position: 'absolute',
        left: `${left}%`,
        top: `${top}%`,
        transform: `translate(${translateX}, ${translateY})`,
        width: '13rem',
        zIndex: 50,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        style={{
          background: 'rgba(8, 8, 18, 0.97)',
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: '0.75rem',
          padding: '0.75rem',
          backdropFilter: 'blur(16px)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.7)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.875rem', color: '#fff', lineHeight: 1.2 }}>
              {player.name}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', marginTop: '0.15rem' }}>
              {player.type === 'ai' ? 'AI' : 'Human'} · {player.role}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.4)',
              cursor: 'pointer',
              fontSize: '0.875rem',
              lineHeight: 1,
              padding: '2px 4px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Personality */}
        {player.personality && (
          <p
            style={{
              fontSize: '0.7rem',
              color: 'rgba(255,255,255,0.55)',
              fontStyle: 'italic',
              marginBottom: '0.5rem',
              lineHeight: 1.4,
            }}
          >
            &ldquo;{player.personality}&rdquo;
          </p>
        )}

        {/* Stats */}
        <div style={{ marginBottom: '0.5rem' }}>
          <div
            style={{
              fontSize: '0.6rem',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.35)',
              marginBottom: '0.25rem',
            }}
          >
            Stats
          </div>
          {Object.entries(player.stats).map(([stat, value]) => (
            <div key={stat} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
              <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.6)', width: '4rem', textTransform: 'capitalize' }}>
                {stat}
              </span>
              <div
                style={{
                  flex: 1,
                  height: '4px',
                  background: 'rgba(255,255,255,0.1)',
                  borderRadius: '2px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${(value / 20) * 100}%`,
                    background: 'rgba(96, 165, 250, 0.7)',
                    borderRadius: '2px',
                  }}
                />
              </div>
              <span
                style={{
                  fontSize: '0.6rem',
                  color: 'rgba(255,255,255,0.4)',
                  fontFamily: 'monospace',
                  width: '1.2rem',
                  textAlign: 'right',
                }}
              >
                {value}
              </span>
            </div>
          ))}
        </div>

        {/* Inventory */}
        {player.inventory.length > 0 && (
          <div style={{ marginBottom: '0.5rem' }}>
            <div
              style={{
                fontSize: '0.6rem',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.35)',
                marginBottom: '0.25rem',
              }}
            >
              Inventory
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
              {player.inventory.map((item, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: '0.6rem',
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '9999px',
                    padding: '1px 6px',
                    color: 'rgba(255,255,255,0.65)',
                  }}
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* AI Reasoning */}
        {player.type === 'ai' && (
          <div>
            <div
              style={{
                fontSize: '0.6rem',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.35)',
                marginBottom: '0.25rem',
              }}
            >
              Reasoning
            </div>
            <div
              style={{
                background: 'rgba(255,255,255,0.05)',
                borderRadius: '0.4rem',
                padding: '0.35rem',
                fontSize: '0.65rem',
                color: 'rgba(255,255,255,0.6)',
                fontStyle: 'italic',
                lineHeight: 1.4,
              }}
            >
              {player.currentReasoning || (
                <span style={{ opacity: 0.4 }}>Thinking...</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PlayerBubble({
  left,
  top,
  text,
  isThinking,
}: {
  left: number;
  top: number;
  text: string | null;
  isThinking: boolean;
}) {
  // Always show toward table center to avoid overflow clipping
  const showBelow = top < 50;
  const translateY = showBelow ? '1.75rem' : 'calc(-100% - 1.75rem)';

  const isSpeech = text !== null;
  const bg = isSpeech ? 'rgba(245, 243, 255, 0.97)' : 'rgba(14, 9, 34, 0.96)';
  const textColor = isSpeech ? '#1a1235' : 'rgba(185, 155, 255, 0.95)';
  const border = isSpeech
    ? '1px solid rgba(180, 170, 255, 0.35)'
    : '1px dashed rgba(120, 90, 210, 0.55)';

  const displayText = text && text.length > 90 ? text.slice(0, 90) + '…' : text;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${left}%`,
        top: `${top}%`,
        transform: `translate(-50%, ${translateY})`,
        maxWidth: '9rem',
        zIndex: 20,
        pointerEvents: 'none',
        animation: 'bubbleFadeIn 0.18s ease-out',
      }}
    >
      <div
        style={{
          background: bg,
          border,
          borderRadius: '0.5rem',
          padding: '0.3rem 0.45rem',
          fontSize: '0.62rem',
          color: textColor,
          lineHeight: 1.45,
          position: 'relative',
          textAlign: 'center',
          backdropFilter: 'blur(6px)',
          boxShadow: '0 2px 12px rgba(0,0,0,0.4)',
        }}
      >
        {isThinking ? (
          <span style={{ display: 'inline-flex', gap: '3px', alignItems: 'center', padding: '1px 2px' }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  background: 'rgba(160, 130, 255, 0.9)',
                  animation: `dotBlink 1.4s ease-in-out ${i * 0.2}s infinite`,
                }}
              />
            ))}
          </span>
        ) : (
          displayText
        )}

        {/* Tail — points toward the avatar */}
        <div
          style={{
            position: 'absolute',
            top: showBelow ? '-5px' : undefined,
            bottom: !showBelow ? '-5px' : undefined,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 0,
            height: 0,
            borderLeft: '5px solid transparent',
            borderRight: '5px solid transparent',
            borderBottom: showBelow ? `5px solid ${bg}` : undefined,
            borderTop: !showBelow ? `5px solid ${bg}` : undefined,
          }}
        />
      </div>
    </div>
  );
}

export default function Table({ players, scene, selectedPlayerId, onSelectPlayer, proposal, isLoading, genre, thinkingPlayerIds, speechBubbles }: Props) {
  const tableGradient =
    genreGradients[genre] ??
    'radial-gradient(ellipse at center, #0d0d1f 0%, #060612 60%, #020208 100%)';

  return (
    <div style={{ position: 'relative', width: '100%', paddingBottom: '100%' }}>
      <style>{`
        @keyframes tableSpinner {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes bubbleFadeIn {
          from { opacity: 0; scale: 0.9; }
          to   { opacity: 1; scale: 1; }
        }
        @keyframes dotBlink {
          0%, 80%, 100% { opacity: 0.2; transform: scale(0.8); }
          40%            { opacity: 1;   transform: scale(1); }
        }
      `}</style>

      <div style={{ position: 'absolute', inset: 0 }}>
        {/* Outer rim */}
        <div
          style={{
            position: 'absolute',
            inset: '8%',
            borderRadius: '50%',
            border: '2px solid rgba(255,255,255,0.10)',
            background: 'rgba(255,255,255,0.02)',
            boxShadow: '0 0 60px rgba(0,0,0,0.6), inset 0 0 40px rgba(0,0,0,0.4)',
          }}
        />

        {/* Table surface */}
        <div
          style={{
            position: 'absolute',
            inset: '10%',
            borderRadius: '50%',
            background: tableGradient,
            border: '1px solid rgba(255,255,255,0.07)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 80px rgba(0,0,0,0.8), inset 0 2px 0 rgba(255,255,255,0.05)',
          }}
          onClick={() => onSelectPlayer(null)}
        >
          {/* Scene text inscribed rect */}
          <div
            style={{
              width: '55%',
              maxHeight: '55%',
              overflowY: 'auto',
              padding: '0.5rem',
              textAlign: 'center',
            }}
          >
            {isLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <div
                  style={{
                    width: '1.5rem',
                    height: '1.5rem',
                    borderRadius: '50%',
                    border: '2px solid rgba(255,255,255,0.15)',
                    borderTopColor: 'rgba(255,255,255,0.8)',
                    animation: 'tableSpinner 0.8s linear infinite',
                  }}
                />
                <span style={{ fontSize: 'clamp(0.6rem, 1.2vw, 0.8rem)', color: 'rgba(255,255,255,0.45)' }}>
                  Generating...
                </span>
              </div>
            ) : scene ? (
              <p
                style={{
                  fontSize: 'clamp(0.6rem, 1.2vw, 0.8rem)',
                  color: 'rgba(255,255,255,0.85)',
                  fontStyle: 'italic',
                  lineHeight: 1.55,
                  textShadow: '0 1px 6px rgba(0,0,0,0.9)',
                }}
              >
                {scene.description}
              </p>
            ) : players.length === 0 ? (
              <p style={{ fontSize: 'clamp(0.6rem, 1.2vw, 0.8rem)', color: 'rgba(255,255,255,0.2)' }}>
                No players yet
              </p>
            ) : (
              <p style={{ fontSize: 'clamp(0.6rem, 1.2vw, 0.8rem)', color: 'rgba(255,255,255,0.28)' }}>
                Start the session to begin
              </p>
            )}
          </div>
        </div>

        {/* Player avatars */}
        {players.map((player, i) => {
          const { left, top } = playerPosition(i, players.length);
          const badge = getVoteBadge(proposal?.votes[player.id]);
          const isSelected = player.id === selectedPlayerId;
          const emoji = getPlayerEmoji(player);
          const isThinking = thinkingPlayerIds?.has(player.id) ?? false;
          const bubbleText = speechBubbles?.get(player.id) ?? null;

          return (
            <div
              key={player.id}
              style={{
                position: 'absolute',
                left: `${left}%`,
                top: `${top}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: 'pointer',
                zIndex: 10,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPlayer(isSelected ? null : player.id);
              }}
            >
              {/* Avatar circle */}
              <div
                style={{
                  width: '2.5rem',
                  height: '2.5rem',
                  borderRadius: '50%',
                  background:
                    player.type === 'ai'
                      ? 'linear-gradient(135deg, #1e3a5f, #2d1b69)'
                      : 'linear-gradient(135deg, #1a3a1a, #2d3a1b)',
                  border: isSelected
                    ? '2px solid rgba(147, 197, 253, 0.9)'
                    : '2px solid rgba(255,255,255,0.18)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.2rem',
                  position: 'relative',
                  boxShadow: isSelected
                    ? '0 0 14px rgba(147, 197, 253, 0.55)'
                    : '0 2px 10px rgba(0,0,0,0.6)',
                  transition: 'border-color 0.15s, box-shadow 0.15s',
                }}
              >
                {emoji}

                {/* Vote badge */}
                {badge && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      width: '1rem',
                      height: '1rem',
                      borderRadius: '50%',
                      background: badge.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.5rem',
                      fontWeight: 700,
                      color: '#000',
                      border: '1px solid rgba(0,0,0,0.5)',
                    }}
                  >
                    {badge.symbol}
                  </div>
                )}
              </div>

              {/* Name label */}
              <div
                style={{
                  marginTop: '0.25rem',
                  fontSize: '0.6rem',
                  color: isSelected ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.55)',
                  maxWidth: '5rem',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textAlign: 'center',
                  textShadow: '0 1px 4px rgba(0,0,0,0.95)',
                  transition: 'color 0.15s',
                }}
              >
                {player.name}
              </div>

            </div>
          );
        })}

        {/* Bubbles rendered separately so they use table-relative coordinates, not avatar-relative */}
        {players.map((player, i) => {
          const { left, top } = playerPosition(i, players.length);
          const isThinking = thinkingPlayerIds?.has(player.id) ?? false;
          const bubbleText = speechBubbles?.get(player.id) ?? null;
          if (!isThinking && !bubbleText) return null;
          return (
            <PlayerBubble
              key={`bubble-${player.id}`}
              left={left}
              top={top}
              text={bubbleText}
              isThinking={isThinking && !bubbleText}
            />
          );
        })}

        {/* Player popover */}
        {selectedPlayerId &&
          (() => {
            const idx = players.findIndex((p) => p.id === selectedPlayerId);
            if (idx === -1) return null;
            const player = players[idx];
            const { left, top } = playerPosition(idx, players.length);
            return (
              <PlayerPopover
                key={selectedPlayerId}
                player={player}
                left={left}
                top={top}
                onClose={() => onSelectPlayer(null)}
              />
            );
          })()}
      </div>
    </div>
  );
}
