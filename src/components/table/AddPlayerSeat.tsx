'use client';

interface AddPlayerSeatProps {
  position: { x: number; y: number };
  onClick: () => void;
}

export default function AddPlayerSeat({ position, onClick }: AddPlayerSeatProps) {
  return (
    <div
      className="absolute flex flex-col items-center"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: 5,
      }}
    >
      <button
        onClick={onClick}
        className="
          w-14 h-14 rounded-full flex items-center justify-center
          bg-white/5 border-2 border-dashed border-white/15
          hover:bg-white/10 hover:border-white/30
          transition-all duration-200 cursor-pointer group
        "
        title="Add a player"
      >
        <span className="text-2xl text-white/20 group-hover:text-white/50 transition-colors">+</span>
      </button>
      <span className="mt-2 text-xs text-white/20 px-2 py-0.5 whitespace-nowrap">
        Add player
      </span>
    </div>
  );
}
