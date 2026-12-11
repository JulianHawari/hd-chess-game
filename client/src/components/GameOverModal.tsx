import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Clock, Eye, Home, RotateCcw, Swords, Trophy } from 'lucide-react';
import { GameMode, GameOverInfo, PieceColor } from '../types/chess';

interface GameOverModalProps {
  open: boolean;
  gameOver: GameOverInfo | null;
  mode: GameMode;
  playerColor?: PieceColor; // Relevant in Online & AI modes
  whiteName: string;
  blackName: string;
  totalMoves: number;
  durationSec: number;
  rematchRequestedByMe?: boolean;
  rematchRequestedByOpponent?: boolean;
  onRematch: () => void;
  onReturnLobby: () => void;
  onCloseInspect: () => void;
}

const REASON_LABELS: Record<GameOverInfo['reason'], string> = {
  checkmate: 'by Checkmate',
  timeout: 'on Time',
  resignation: 'by Resignation',
  stalemate: 'by Stalemate',
  draw_agreement: 'by Mutual Agreement',
  insufficient_material: 'by Insufficient Material',
  threefold_repetition: 'by Threefold Repetition',
  fifty_move_rule: 'by 50-Move Rule',
  abandonment: 'by Opponent Disconnection',
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.max(0, Math.floor(sec % 60));
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  open,
  gameOver,
  mode,
  playerColor,
  whiteName,
  blackName,
  totalMoves,
  durationSec,
  rematchRequestedByMe = false,
  rematchRequestedByOpponent = false,
  onRematch,
  onReturnLobby,
  onCloseInspect,
}) => {
  if (!gameOver) return null;

  const isDraw = gameOver.winner === 'draw';
  const winnerName =
    gameOver.winner === 'w' ? whiteName : gameOver.winner === 'b' ? blackName : 'Draw';

  const didPlayerWin =
    !isDraw && playerColor ? gameOver.winner === playerColor : !isDraw;

  const headline = isDraw
    ? 'Match Drawn'
    : mode === 'local'
    ? `${winnerName} Wins!`
    : didPlayerWin
    ? 'Victory!'
    : `${winnerName} Wins`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.92, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, y: 18, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="relative w-full max-w-md rounded-3xl bg-[#0E141E]/95 border border-white/15 p-6 sm:p-7 shadow-[0_32px_90px_rgba(0,0,0,0.88)] overflow-hidden"
          >
            {/* Top Ambient Accent Glow */}
            <div
              className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-44 rounded-full blur-3xl pointer-events-none"
              style={{
                background: isDraw
                  ? 'rgba(148, 163, 184, 0.22)'
                  : didPlayerWin
                  ? 'rgba(245, 158, 11, 0.28)'
                  : 'rgba(244, 63, 94, 0.22)',
              }}
            />

            {/* Inspect Board Close Button */}
            <button
              type="button"
              onClick={onCloseInspect}
              className="absolute top-4 right-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Inspect
            </button>

            <div className="relative flex flex-col items-center text-center">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 border shadow-lg ${
                  isDraw
                    ? 'bg-slate-500/15 border-slate-400/30 text-slate-200'
                    : didPlayerWin
                    ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                    : 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                }`}
              >
                {isDraw ? <Award className="w-8 h-8" /> : <Trophy className="w-8 h-8" />}
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {headline}
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                {isDraw
                  ? `Game drawn ${REASON_LABELS[gameOver.reason]}`
                  : `${winnerName} (${gameOver.winner === 'w' ? 'White' : 'Black'}) won ${
                      REASON_LABELS[gameOver.reason]
                    }`}
              </p>

              {/* Match Stats Grid */}
              <div className="grid grid-cols-2 gap-3 w-full mt-6">
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 mb-1">
                    <Swords className="w-3.5 h-3.5 text-amber-400" />
                    Total Moves
                  </div>
                  <div className="text-lg font-bold text-white tabular-nums">
                    {Math.ceil(totalMoves / 2)}{' '}
                    <span className="text-xs font-normal text-slate-400">({totalMoves} ply)</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 mb-1">
                    <Clock className="w-3.5 h-3.5 text-sky-400" />
                    Duration
                  </div>
                  <div className="text-lg font-bold text-white tabular-nums">
                    {formatDuration(durationSec)}
                  </div>
                </div>
              </div>

              {mode === 'online' && rematchRequestedByOpponent && !rematchRequestedByMe && (
                <div className="w-full mt-4 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-xs font-medium">
                  Opponent wants a rematch! Click Accept Rematch below.
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-2 gap-3 w-full mt-6">
                <button
                  type="button"
                  onClick={onRematch}
                  disabled={mode === 'online' && rematchRequestedByMe}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-60 text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.28)] transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  {mode === 'online'
                    ? rematchRequestedByMe
                      ? 'Waiting...'
                      : rematchRequestedByOpponent
                      ? 'Accept Rematch'
                      : 'Rematch'
                    : 'Play Again'}
                </button>

                <button
                  type="button"
                  onClick={onReturnLobby}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-100 transition-all"
                >
                  <Home className="w-4 h-4" />
                  Lobby
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

