import { registerSSEClient } from '@/lib/game/state';

/**
 * GET /api/stream?sessionId=xxx — SSE endpoint for real-time game updates.
 * 
 * Events:
 * - message: A new GameMessage was added
 * - proposal_detected: Validation layer found a proposal
 * - consensus_reached: Consensus was reached on a proposal
 * - dice_roll: Resolution dice roll
 * - scene_start: New scene beginning
 * - scene_end: Scene concluding
 * - state_update: General session state change (phase, waiting for player, etc.)
 * - ocean_update: Big 5 scores updated
 * - error: Something went wrong
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('sessionId');

  if (!sessionId) {
    return new Response('Missing sessionId', { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection event
      controller.enqueue(
        encoder.encode(`event: connected\ndata: ${JSON.stringify({ sessionId })}\n\n`)
      );

      // Register this client for SSE updates
      const unsubscribe = registerSSEClient(sessionId, (event: string, data: unknown) => {
        try {
          const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          // Controller closed
        }
      });

      // Send heartbeat every 15 seconds to keep connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          clearInterval(heartbeat);
        }
      }, 15000);

      // Cleanup on close
      request.signal.addEventListener('abort', () => {
        unsubscribe();
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
