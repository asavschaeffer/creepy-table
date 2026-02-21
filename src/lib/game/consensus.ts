import { Proposal, Session } from '@/types';

export function checkConsensus(
  proposal: Proposal,
  session: Session
): 'approved' | 'rejected' | 'pending' {
  const playerCount = session.players.length;
  const votes = Object.values(proposal.votes);
  const nonPending = votes.filter((v) => v !== 'pending');

  if (nonPending.length < playerCount) return 'pending';

  const approvals = votes.filter((v) => v === 'approve').length;
  const rejections = votes.filter((v) => v === 'reject').length;

  switch (session.consensusThreshold) {
    case 'unanimous':
      if (approvals === playerCount) return 'approved';
      if (rejections > 0) return 'rejected';
      return 'pending';
    case 'majority':
      if (approvals > playerCount / 2) return 'approved';
      if (rejections >= playerCount / 2) return 'rejected';
      return 'pending';
    case 'two-thirds':
      if (approvals >= (playerCount * 2) / 3) return 'approved';
      if (rejections > playerCount / 3) return 'rejected';
      return 'pending';
    default:
      return 'pending';
  }
}
