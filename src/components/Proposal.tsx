'use client';

import { useState } from 'react';
import { Proposal as ProposalType, Player } from '@/types';

interface Props {
  proposal: ProposalType | null;
  players: Player[];
  currentHumanId: string | null;
  onPropose: (action: string) => void;
  onVote: (vote: 'approve' | 'reject' | 'modify') => void;
  onAdvanceScene: () => void;
  disabled?: boolean;
}

export default function Proposal({
  proposal,
  players,
  currentHumanId,
  onPropose,
  onVote,
  onAdvanceScene,
  disabled,
}: Props) {
  const [proposalText, setProposalText] = useState('');

  const handlePropose = () => {
    if (!proposalText.trim()) return;
    onPropose(proposalText.trim());
    setProposalText('');
  };

  const getPlayerName = (id: string) => players.find((p) => p.id === id)?.name || 'Unknown';

  const voteLabels: Record<string, { icon: string; color: string }> = {
    approve: { icon: '✓', color: 'text-green-400' },
    reject: { icon: '✗', color: 'text-red-400' },
    modify: { icon: '~', color: 'text-yellow-400' },
    pending: { icon: '?', color: 'text-white/30' },
  };

  const humanHasVoted =
    proposal && currentHumanId && proposal.votes[currentHumanId] !== 'pending';

  return (
    <div className="flex h-full flex-col rounded-xl border border-white/10 bg-black/30 backdrop-blur-sm">
      <h2 className="border-b border-white/10 px-4 py-3 text-sm font-semibold uppercase tracking-widest text-white/50">
        {proposal ? 'Current Proposal' : 'Make a Proposal'}
      </h2>

      <div className="flex-1 p-4">
        {proposal ? (
          <div className="space-y-4">
            <div>
              <div className="mb-1 text-xs text-white/40">
                {getPlayerName(proposal.playerId)} proposes:
              </div>
              <p className="rounded-lg bg-white/5 p-3 text-sm text-white/90 italic">
                &ldquo;{proposal.action}&rdquo;
              </p>
            </div>

            <div>
              <div className="mb-2 text-xs text-white/40">Votes:</div>
              <div className="grid grid-cols-2 gap-2">
                {players.map((player) => {
                  const vote = proposal.votes[player.id] || 'pending';
                  const { icon, color } = voteLabels[vote];
                  return (
                    <div
                      key={player.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span className={`font-bold ${color}`}>[{icon}]</span>
                      <span className="text-white/70">{player.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {proposal.status === 'approved' && (
              <div className="space-y-2">
                <div className="rounded-lg bg-green-500/10 border border-green-500/20 p-3 text-center text-sm text-green-400 font-medium">
                  Proposal Approved
                </div>
                <button
                  onClick={onAdvanceScene}
                  className="w-full rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-500 transition-colors"
                >
                  Advance Scene →
                </button>
              </div>
            )}

            {proposal.status === 'rejected' && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-center text-sm text-red-400 font-medium">
                Proposal Rejected — Make a new one
              </div>
            )}

            {proposal.status === 'voting' && currentHumanId && !humanHasVoted && (
              <div className="flex gap-2">
                <button
                  onClick={() => onVote('approve')}
                  className="flex-1 rounded-lg bg-green-600/20 py-2 text-sm font-medium text-green-400 hover:bg-green-600/30 border border-green-600/30"
                >
                  Approve
                </button>
                <button
                  onClick={() => onVote('reject')}
                  className="flex-1 rounded-lg bg-red-600/20 py-2 text-sm font-medium text-red-400 hover:bg-red-600/30 border border-red-600/30"
                >
                  Reject
                </button>
                <button
                  onClick={() => onVote('modify')}
                  className="flex-1 rounded-lg bg-yellow-600/20 py-2 text-sm font-medium text-yellow-400 hover:bg-yellow-600/30 border border-yellow-600/30"
                >
                  Modify
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={proposalText}
              onChange={(e) => setProposalText(e.target.value)}
              placeholder={
                disabled
                  ? 'Start session first...'
                  : 'Propose an action for the council...'
              }
              disabled={disabled}
              rows={3}
              className="w-full resize-none rounded-lg bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:ring-1 focus:ring-white/20 disabled:opacity-50"
            />
            <button
              onClick={handlePropose}
              disabled={disabled || !proposalText.trim()}
              className="w-full rounded-lg bg-white/10 py-2 text-sm font-medium text-white hover:bg-white/20 disabled:opacity-30 transition-colors"
            >
              Submit Proposal
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
