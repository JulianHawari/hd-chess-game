import React from 'react';
import { motion } from 'framer-motion';

interface EvalBarProps {
  evalCp: number; // From White's perspective (+ = White ahead, - = Black ahead)
  flipped: boolean; // True when Black is at the bottom
}

export const EvalBar: React.FC<EvalBarProps> = ({ evalCp, flipped }) => {
  const isMateForWhite = evalCp > 90000;
  const isMateForBlack = evalCp < -90000;

  // Sigmoid-like clamping from -1000cp..+1000cp -> 5%..95% (0% / 100% for mate)
  let whitePercent = 50;
  if (isMateForWhite) {
    whitePercent = 100;
  } else if (isMateForBlack) {
    whitePercent = 0;
  } else {
    // Smooth logistic curve so +300cp ~ 76%, +600cp ~ 90%
    const clamped = Math.max(-1200, Math.min(1200, evalCp));
    whitePercent = 50 + 46 * Math.tanh(clamped / 420);
  }

  const label = isMateForWhite
    ? 'M'
    : isMateForBlack
    ? 'M'
    : `${evalCp >= 0 ? '+' : ''}${(evalCp / 100).toFixed(1)}`;

  const whiteWinning = evalCp >= 0;

  // If not flipped: Black is on top, White fills from bottom up.
  // If flipped: White is on top, Black is on bottom.
  const bottomIsWhite = !flipped;
  const bottomFillPercent = bottomIsWhite ? whitePercent : 100 - whitePercent;

  return (
    <div
      className="relative w-5 sm:w-8 self-stretch rounded-lg sm:rounded-xl overflow-hidden border border-white/[0.12] bg-[#161B24] shadow-[0_12px_32px_rgba(0,0,0,0.55)] flex flex-col justify-end select-none shrink-0"
      title={`Live Evaluation: ${label} (${whiteWinning ? 'White' : 'Black'} advantage)`}
    >
      {/* Top background represents top side */}
      <div
        className={`absolute inset-0 ${
          bottomIsWhite ? 'bg-[#171C26]' : 'bg-gradient-to-b from-[#F8F5EE] to-[#DDD4C2]'
        }`}
      />

      {/* Animated Bottom Fill */}
      <motion.div
        className={`relative w-full ${
          bottomIsWhite
            ? 'bg-gradient-to-t from-[#E5DCCB] via-[#F5F0E6] to-[#FFFFFF]'
            : 'bg-gradient-to-t from-[#0F131A] via-[#1B2230] to-[#263042]'
        }`}
        initial={false}
        animate={{ height: `${bottomFillPercent}%` }}
        transition={{ type: 'spring', stiffness: 130, damping: 22 }}
      />

      {/* Center 0.0 Equator Tick */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-px h-[1.5px] bg-amber-400/55 pointer-events-none z-10" />

      {/* Score Readout pinned to winning side's end */}
      <div
        className={`absolute inset-x-0 flex justify-center z-20 px-0.5 text-[8px] sm:text-[9.5px] font-mono font-bold tracking-tighter tabular-nums ${
          (whiteWinning && bottomIsWhite) || (!whiteWinning && !bottomIsWhite)
            ? 'bottom-1 sm:bottom-1.5'
            : 'top-1 sm:top-1.5'
        } ${whiteWinning ? 'text-slate-900' : 'text-slate-200'}`}
      >
        {label}
      </div>
    </div>
  );
};

