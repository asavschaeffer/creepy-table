'use client';

import { Session, GameMessage, DeliberationState, DiceRollData, PlayerStatus } from '@/types';
import TableSurface from './table/TableSurface';
import PlayerAvatar from './table/PlayerAvatar';
import AddPlayerSeat from './table/AddPlayerSeat';
import DiceRollComponent from './table/DiceRoll';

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
 * Get the latest bubble messages for a player.
 * Only returns messages from the last 15 seconds to avoid stale bubbles.
 */
function getLatestBubbles(
  messages: GameMessage[],
  playerId: string,
  maxAge = 15000
): {
  thought: GameMessage | null;
  speech: GameMessage | null;
  vote: GameMessage | null;
} {
  const now = Date.now();
  const recent = messages.filter(
    m => m.playerId === playerId && now - m.timestamp < maxAge
  );

  const thought = [...recent].reverse().find(m => m.type === 'think') || null;
  const speech = [...recent].reverse().find(m => m.type === 'speak') || null;
  const vote = [...recent].reverse().find(m => m.type === 'vote') || null;

  return { thought, speech, vote };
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

  // Total seats = players + 1 for the "add" seat, so spacing is even
  const totalSeats = players.length + 1;

  return (
    <div className="relative w-full max-w-xl mx-auto">
      {/* Phase indicator - above the table */}
      <div className="flex justify-center mb-2 z-30 relative">
        <PhaseIndicator deliberation={deliberation} players={players} />
      </div>

      <div className="relative">
        <TableSurface genre={session.genre}>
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
          const bubbles = getLatestBubbles(messages, player.id);
          const voteStatus = session.currentProposal?.votes[player.id];

          return (
            <PlayerAvatar
              key={player.id}
              player={player}
              position={position}
              isActive={player.id === activePlayerId}
              currentStep={player.id === activePlayerId ? deliberation.currentStep : 'waiting'}
              latestThought={bubbles.thought}
              latestSpeech={bubbles.speech}
              latestVote={bubbles.vote}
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

function PhaseIndicator({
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
    <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10">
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
    </div>
  );
}
