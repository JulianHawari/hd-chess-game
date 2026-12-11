import React from 'react';
import { Cpu, Crown, Shield, User, Wifi, WifiOff } from 'lucide-react';
import { PieceColor, PieceSymbol } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface PlayerCardProps {
  name: string;
  subtitle: string;
  color: PieceColor;
  isActiveTurn: boolean;
  timeMs: number | null;
  capturedPieces: string[]; // Opponent pieces captured by this player
  materialAdvantage: number; // Positive if this player is ahead in material
  isAI?: boolean;
  isThinking?: boolean;
  connectionStatus?: 'connected' | 'reconnecting' | 'waiting';
}

function formatClock(ms: number | null): string {
  if (ms === null) return '∞';
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (clamped < 10_000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  name,
  subtitle,
  color,
  isActiveTurn,
  timeMs,
  capturedPieces,
  materialAdvantage,
  isAI = false,
  isThinking = false,
  connectionStatus,
}) => {
  const isLowTime = timeMs !== null && timeMs > 0 && timeMs < 10_000 && isActiveTurn;
  const capturedColor: PieceColor = color === 'w' ? 'b' : 'w';

  return (
    <div
      className={`relative flex items-center justify-between gap-2 sm:gap-3 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl sm:rounded-2xl backdrop-blur-xl transition-all duration-300 border ${
        isActiveTurn
          ? 'bg-white/[0.065] border-amber-400/40 shadow-[0_0_28px_rgba(245,158,11,0.12)]'
          : 'bg-white/[0.03] border-white/[0.08]'
      }`}
    >
      {/* Left: Avatar + Name + Captured Strip */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div
          className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 border ${
            color === 'w'
              ? 'bg-gradient-to-br from-slate-100 to-amber-100/90 text-slate-900 border-white/60 shadow-inner'
              : 'bg-gradient-to-br from-slate-800 to-slate-950 text-slate-100 border-white/15 shadow-inner'
          }`}
        >
          {isAI ? (
            <Cpu className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500" />
          ) : color === 'w' ? (
            <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
          ) : (
            <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
          )}

          {isActiveTurn && (
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm sm:text-[15px] text-slate-100 truncate max-w-[150px] sm:max-w-[210px]">
              {name}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-slate-300 tabular-nums">
              {subtitle}
            </span>

            {isThinking && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-amber-500/10 border border-amber-400/25 px-2 py-0.5 rounded-full animate-pulse">
                Calculating...
              </span>
            )}

            {connectionStatus === 'connected' && (
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded-full"
                title="Connected to authoritative server"
              >
                <Wifi className="w-3 h-3" />
                <span className="hidden sm:inline">Live</span>
              </span>
            )}

            {connectionStatus === 'reconnecting' && (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full animate-pulse">
                <WifiOff className="w-3 h-3" />
                Reconnecting...
              </span>
            )}
          </div>

          {/* Captured Pieces Strip + Net Material Advantage */}
          <div className="flex items-center gap-1.5 mt-1 min-h-[18px]">
            <div className="flex items-center -space-x-1.5 overflow-hidden">
              {capturedPieces.length === 0 ? (
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <User className="w-3 h-3 opacity-60" />
                  {color === 'w' ? 'White Pieces' : 'Black Pieces'}
                </span>
              ) : (
                capturedPieces.map((piece, i) => (
                  <div key={`${piece}-${i}`} className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0">
                    <ChessPieceSvg
                      type={piece as PieceSymbol}
                      color={capturedColor}
                      withShadow={false}
                    />
                  </div>
                ))
              )}
            </div>
            {materialAdvantage > 0 && (
              <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 rounded-md tabular-nums">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Precision Turn Clock */}
      <div
        className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg sm:rounded-xl font-mono text-sm sm:text-lg font-bold tracking-tight tabular-nums transition-all shrink-0 border ${
          isLowTime
            ? 'bg-rose-500/25 border-rose-500/60 text-rose-200 animate-pulse shadow-[0_0_20px_rgba(244,63,94,0.35)]'
            : isActiveTurn
            ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_4px_16px_rgba(251,191,36,0.28)]'
            : 'bg-black/40 text-slate-400 border-white/[0.07]'
        }`}
      >
        {formatClock(timeMs)}
      </div>
    </div>
  );
};

