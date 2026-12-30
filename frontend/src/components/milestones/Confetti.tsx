import { useEffect, useState } from 'react';

const COLORS = ['#0ea5e9', '#f59e0b', '#059669', '#8b5cf6', '#ec4899'];
const PIECES = 40;
const MAX_DELAY_S = 0.4;
const FALL_S = 1.8;

/** One brief burst over the whole screen. Hidden when the user prefers reduced motion. */
export function Confetti({ onDone }: { onDone: () => void }) {
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      backgroundColor: COLORS[i % COLORS.length],
      animation: `confetti-fall ${FALL_S}s ${Math.random() * MAX_DELAY_S}s ease-in both`,
    })),
  );

  useEffect(() => {
    const timer = setTimeout(onDone, (FALL_S + MAX_DELAY_S) * 1000);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 overflow-hidden motion-reduce:hidden">
      {pieces.map((style, i) => (
        <span key={i} style={style} className="absolute top-0 h-3 w-2 rounded-sm" />
      ))}
    </div>
  );
}
