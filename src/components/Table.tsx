'use client';

import { useMemo } from 'react';
import { Session, GameMessage, DeliberationState, DiceRollData, PlayerStatus } from '@/types';
import TableSurface from './table/TableSurface';
import PlayerAvatar from './table/PlayerAvatar';
import AddPlayerSeat from './table/AddPlayerSeat';
import DiceRollComponent from './table/DiceRoll';
import NarrationOverlay from './table/SceneCard';
import { Badge } from '@/components/ui/warcraftcn/badge';

interface TableProps {
  session: Session;
  activeDiceRoll: { roll: DiceRollData; playerName: string } | null;
  playerStatuses: Record<string, PlayerStatus>;
  recentOceanUpdates: Record<string, number>;
  onDiceRollComplete: () => void;
  onPlayerClick: (playerId: string) => void;
  onAddPlayer: () => void;
}

/**
 * Calculate position around the elliptical table.
 * Returns percentage coordinates (0-100).
 */
function getPlayerPosition(index: number, total: number): { x: number; y: number } {
  // Start from top, go clockwise
  const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
  const radiusX = 44; // wider for elliptical table
  const radiusY = 40;
  return {
    x: 50 + radiusX * Math.cos(angle),
    y: 50 + radiusY * Math.sin(angle),
  };
}

/**
 * Get recent messages for a player within the time window.
 * Returns all bubble-worthy messages sorted oldest→newest.
 */
const BUBBLE_TYPES = new Set(['think', 'speak', 'vote', 'propose']);

function getRecentMessages(
  messages: GameMessage[],
  playerId: string,
  maxAge = 25000,
): GameMessage[] {
  const now = Date.now();
  return messages.filter(
    m => m.playerId === playerId && BUBBLE_TYPES.has(m.type) && now - m.timestamp < maxAge,
  );
}

export default function Table({
  session,
  activeDiceRoll,
  playerStatuses,
  recentOceanUpdates,
  onDiceRollComplete,
  onPlayerClick,
  onAddPlayer,
}: TableProps) {
  const { players, currentScene, messages, deliberation } = session;
  const activePlayerId = players[deliberation.currentPlayerIndex]?.id;

  // Get the latest outcome narration (dm_narration that isn't a DC message)
  const latestOutcome = useMemo(() => {
    const narrations = messages.filter(
      m => m.type === 'dm_narration' && !m.content.startsWith('The DM assesses')
    );
    return narrations.length > 0 ? narrations[narrations.length - 1] : null;
  }, [messages]);

  // Total seats = players + 1 for the "add" seat, so spacing is even
  const totalSeats = players.length + 1;

  return (
    <div className="relative w-full max-w-xl mx-auto">
      <div className="relative">
        <TableSurface genre={session.genre}>
          {/* Narration overlay — center of the table */}
          <NarrationOverlay
            sceneText={currentScene?.description ?? null}
            outcomeText={latestOutcome?.content ?? null}
            sceneId={currentScene?.id ?? null}
          />

          {/* Dice roll animation */}
          {activeDiceRoll && (
            <DiceRollComponent
              diceRoll={activeDiceRoll.roll}
              playerName={activeDiceRoll.playerName}
              onComplete={onDiceRollComplete}
            />
          )}
        </TableSurface>

        {/* Players positioned around the table */}
        {players.map((player, i) => {
          const position = getPlayerPosition(i, totalSeats);
          const recent = getRecentMessages(messages, player.id);
          const voteStatus = session.currentProposal?.votes[player.id];

          return (
            <PlayerAvatar
              key={player.id}
              player={player}
              position={position}
              isActive={player.id === activePlayerId}
              currentStep={player.id === activePlayerId ? deliberation.currentStep : 'waiting'}
              recentMessages={recent}
              voteStatus={voteStatus}
              playerStatus={playerStatuses[player.id]}
              recentlyAssessed={!!recentOceanUpdates[player.id]}
              onClick={() => onPlayerClick(player.id)}
            />
          );
        })}

        {/* Add player seat — always the last position */}
        <AddPlayerSeat
          position={getPlayerPosition(players.length, totalSeats)}
          onClick={onAddPlayer}
        />
      </div>
    </div>
  );
}

// ─── Phase Indicator ───────────────────────────────────────────────

export function PhaseIndicator({
  deliberation,
  players,
}: {
  deliberation: DeliberationState;
  players: Session['players'];
}) {
  const activePlayer = players[deliberation.currentPlayerIndex];

  const phaseLabels: Record<string, string> = {
    idle: 'Waiting...',
    scene_presented: 'New Scene',
    deliberating: 'Deliberation',
    proposal_active: 'Voting',
    resolving: 'Rolling Dice...',
    narrating: 'DM Narrating...',
  };

  const stepLabels: Record<string, string> = {
    waiting: 'Waiting for input',
    thinking: 'Thinking...',
    speaking: 'Speaking...',
    voting: 'Voting...',
  };

  return (
    <Badge variant="outline" className="flex items-center gap-2 backdrop-blur-md">
      {/* Phase dot */}
      <div className={`w-2 h-2 rounded-full ${
        deliberation.phase === 'resolving' ? 'bg-amber-400 animate-pulse'
        : deliberation.phase === 'proposal_active' ? 'bg-emerald-400 animate-pulse'
        : deliberation.running ? 'bg-blue-400 animate-pulse'
        : 'bg-white/30'
      }`} />

      <span className="text-[10px] text-white/60 font-medium uppercase tracking-wider">
        {phaseLabels[deliberation.phase] || deliberation.phase}
      </span>

      {deliberation.phase === 'deliberating' && activePlayer && (
        <>
          <span className="text-white/20">·</span>
          <span className="text-[10px] text-white/40">
            {activePlayer.name}: {stepLabels[deliberation.currentStep]}
          </span>
          <span className="text-white/20">·</span>
          <span className="text-[10px] text-white/30">
            Round {deliberation.currentRound}
          </span>
        </>
      )}
    </Badge>
  );
}
