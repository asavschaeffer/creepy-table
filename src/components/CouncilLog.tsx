'use client';

import { useState, useRef, useEffect } from 'react';
import { CouncilMessage, Player } from '@/types';

interface Props {
  messages: CouncilMessage[];
  players: Player[];
  onSendMessage: (content: string) => void;
  disabled?: boolean;
}

export default function CouncilLog({ messages, players, onSendMessage, disabled }: Props) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || disabled) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const getPlayerColor = (playerId: string) => {
    const player = players.find((p) => p.id === playerId);
    if (!player) return 'text-white/70';
    return player.type === 'human' ? 'text-blue-400' : 'text-purple-400';
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-white/10 bg-black/30 backdrop-blur-sm">
      <h2 className="border-b border-white/10 px-4 py-3 text-sm font-semibold uppercase tracking-widest text-white/50">
        Council Log
      </h2>

      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-4" style={{ minHeight: '200px', maxHeight: '350px' }}>
        {messages.length === 0 && (
          <p className="text-center text-sm text-white/30 italic">
            The council awaits discussion...
          </p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className="text-sm">
            <span className={`font-semibold ${getPlayerColor(msg.playerId)}`}>
              {msg.playerName}:
            </span>{' '}
            <span className="text-white/80">{msg.content}</span>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10 p-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={disabled ? 'Start session to chat...' : 'Type message...'}
            disabled={disabled}
            className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:ring-1 focus:ring-white/20 disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={disabled || !input.trim()}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 disabled:opacity-30"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
