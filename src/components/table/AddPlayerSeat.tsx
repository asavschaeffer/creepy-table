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
          bg-amber-900/10 border-2 border-dashed border-amber-500/20
          hover:bg-amber-900/20 hover:border-amber-500/40
          transition-all duration-200 cursor-pointer group
        "
        title="Add a player"
      >
        <span className="text-2xl text-amber-400/30 group-hover:text-amber-400/60 transition-colors">+</span>
      </button>
      <span className="mt-2 text-xs text-amber-400/30 px-2 py-0.5 whitespace-nowrap">
        Add player
      </span>
    </div>
  );
}
