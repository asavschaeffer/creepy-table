import { Proposal, Session } from '@/types';

/**
 * Check if a proposal has reached consensus among all players.
 * Only counts 'approve' and 'reject' — 'pending' votes are still outstanding.
 */
export function checkConsensus(
  proposal: Proposal,
  session: Session
): 'approved' | 'rejected' | 'pending' {
  const playerCount = session.players.length;
  if (playerCount === 0) return 'pending';

  const votes = Object.values(proposal.votes);
  const approvals = votes.filter((v) => v === 'approve').length;
  const rejections = votes.filter((v) => v === 'reject').length;
  const pending = votes.filter((v) => v === 'pending').length;

  // Can't decide until everyone has voted
  if (pending > 0) return 'pending';

  switch (session.consensusThreshold) {
    case 'unanimous':
      if (approvals === playerCount) return 'approved';
      return 'rejected';

    case 'majority':
      if (approvals > playerCount / 2) return 'approved';
      return 'rejected';

    case 'two-thirds': {
      const threshold = Math.ceil((playerCount * 2) / 3);
      if (approvals >= threshold) return 'approved';
      return 'rejected';
    }

    default:
      return 'pending';
  }
}
