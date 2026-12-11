import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Play, Radar, Sparkles, X, Zap } from 'lucide-react';
import { OracleAnalysisResult, PieceColor, PieceSymbol } from '../types/chess';

interface AdminOracleHUDProps {
  analysis: OracleAnalysisResult | null;
  isCalculating: boolean;
  visualStyle: 'arrows' | 'stealth' | 'off';
  focusedRank: number;
  allowedColors: PieceColor[];
  canAutoPlay: boolean;
  compactMobile?: boolean;
  onSelectRank: (rank: number) => void;
  onExecuteMove: (from: string, to: string, promotion?: PieceSymbol) => void;
  onToggleStealth: () => void;
  onCloseOracle: () => void;
}

function formatEval(evalWhiteCp: number, mateInPly?: number | null): string {
  if (mateInPly) {
    return mateInPly > 0 ? `M${Math.abs(mateInPly)}` : `-M${Math.abs(mateInPly)}`;
  }
  if (Math.abs(evalWhiteCp) > 90000) {
    return evalWhiteCp > 0 ? '+M' : '-M';
  }
  const pawns = evalWhiteCp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

export const AdminOracleHUD: React.FC<AdminOracleHUDProps> = ({
  analysis,
  isCalculating,
  visualStyle,
  focusedRank,
  allowedColors,
  canAutoPlay,
  compactMobile = false,
  onSelectRank,
  onExecuteMove,
  onToggleStealth,
  onCloseOracle,
}) => {
  const [expandedMobile, setExpandedMobile] = useState(false);

  // In Ghost Stealth mode:
  // Avoid rendering duplicate floating pills if both mobile + desktop mounts exist:
  // Only render the tiny discreet bottom-left stealth indicator from the non-compact (or single) mount!
  if (visualStyle === 'stealth') {
    if (compactMobile) return null;
    const topMove = analysis?.candidates[0];
    return (
      <div className="fixed bottom-2.5 left-2.5 z-40 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/[0.06] text-[10px] font-mono text-slate-400 select-none opacity-60 active:opacity-100 hover:opacity-100 transition-opacity">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80" />
        <span>
          {topMove
            ? `${topMove.san} (${topMove.winProbPercent}%)${
                topMove.predictedReply ? ` → ${topMove.predictedReply.san}` : ''
              }`
            : '...'}
        </span>
        <button
          type="button"
          onClick={onToggleStealth}
          title="Expand Tactical Oracle"
          className="text-slate-300 hover:text-emerald-300 p-0.5 ml-0.5"
        >
          <Eye className="w-3 h-3" />
        </button>
      </div>
    );
  }

  const isPredictingOwnTurn = analysis ? allowedColors.includes(analysis.turn) : true;
  const activeCandidate =
    analysis?.candidates.find((c) => c.rank === focusedRank) || analysis?.candidates[0];

  // COMPACT MOBILE BAR (Fits cleanly in 1 slim row right above the chessboard on phones!)
  if (compactMobile) {
    return (
      <div className="rounded-xl bg-[#0A1318]/95 backdrop-blur-xl border border-emerald-400/35 px-2.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.65)] space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          {/* Top 3 Touch Candidate Chips */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
              <Radar className={`w-3 h-3 ${isCalculating ? 'animate-spin' : ''}`} />
            </span>

            {!analysis || analysis.candidates.length === 0 ? (
              <span className="text-[11px] font-mono text-slate-400 px-1.5">
                {isCalculating ? 'Analyzing...' : 'Ready'}
              </span>
            ) : (
              analysis.candidates.map((cand) => {
                const selected = focusedRank === cand.rank;
                return (
                  <button
                    key={`${cand.rank}-${cand.san}`}
                    type="button"
                    onClick={() => onSelectRank(cand.rank)}
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-all ${
                      selected
                        ? isPredictingOwnTurn
                          ? 'bg-emerald-500/20 border-emerald-400 text-white'
                          : 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-white/[0.04] border-white/10 text-slate-300'
                    }`}
                  >
                    <span className="text-[9.5px] opacity-75">#{cand.rank}</span>
                    <span>{cand.san}</span>
                    <span className="text-[9.5px] text-emerald-300">{cand.winProbPercent}%</span>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Quick Mobile Controls: 1-Tap Play + Expand + Stealth + Close */}
          <div className="flex items-center gap-1 shrink-0">
            {canAutoPlay && isPredictingOwnTurn && activeCandidate && (
              <button
                type="button"
                onClick={() =>
                  onExecuteMove(
                    activeCandidate.from,
                    activeCandidate.to,
                    (activeCandidate.promotion as PieceSymbol | undefined) || undefined
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-400 active:bg-emerald-300 text-slate-950 text-[10.5px] font-extrabold shadow"
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                Play
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpandedMobile((v) => !v)}
              className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-slate-300"
              aria-label="Toggle continuation details"
            >
              {expandedMobile ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleStealth}
              className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-amber-300"
              title="Ghost Stealth Mode"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onCloseOracle}
              className="p-1.5 rounded-lg bg-white/[0.04] text-slate-400"
              title="Close Oracle"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Optional Expanded Mobile Continuation Line */}
        {expandedMobile && activeCandidate && (
          <div className="pt-1.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-slate-300">
            <div>
              <span className="text-amber-300 font-semibold mr-1.5">{activeCandidate.tag}</span>
              <span className="text-slate-400">Line: </span>
              <span>{activeCandidate.pvSan.join(' → ')}</span>
            </div>
            {activeCandidate.predictedReply && (
              <span className="text-rose-300">
                {isPredictingOwnTurn ? 'Opp:' : 'Counter:'}{' '}
                <strong>{activeCandidate.predictedReply.san}</strong>
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // FULL DESKTOP HUD CARD
  return (
    <div className="rounded-2xl bg-[#0A1318]/95 backdrop-blur-xl border border-emerald-400/35 p-3.5 shadow-[0_16px_45px_rgba(0,0,0,0.75),0_0_25px_rgba(16,185,129,0.12)] space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
            <Radar className={`w-3.5 h-3.5 ${isCalculating ? 'animate-spin' : ''}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                Admin Oracle
              </span>
              <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/25">
                Invisible to Opponent
              </span>
            </div>
            <p className="text-[10.5px] text-slate-400 truncate">
              {isPredictingOwnTurn
                ? 'Winning Move Predictor & Continuation'
                : 'Predicting Opponent’s Next Move & Counter'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleStealth}
            title="Switch to Ghost Stealth Mode (` key or hold Knight icon)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-[10px] font-semibold text-slate-300 transition-colors"
          >
            <EyeOff className="w-3 h-3 text-amber-300" />
            Stealth
          </button>
          <button
            type="button"
            onClick={onCloseOracle}
            title="Disable Admin Oracle"
            className="p-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Candidate Predictions List */}
      {!analysis || analysis.candidates.length === 0 ? (
        <div className="py-3 text-center text-xs text-slate-400 font-mono">
          {isCalculating ? 'Scanning tactical tree...' : 'Waiting for active position...'}
        </div>
      ) : (
        <div className="space-y-1.5">
          {analysis.candidates.map((cand) => {
            const isSelected = focusedRank === cand.rank;
            return (
              <div
                key={`${cand.rank}-${cand.from}-${cand.to}`}
                onMouseEnter={() => onSelectRank(cand.rank)}
                onClick={() => onSelectRank(cand.rank)}
                className={`group rounded-xl p-2.5 border transition-all cursor-pointer ${
                  isSelected
                    ? isPredictingOwnTurn
                      ? 'bg-emerald-500/[0.12] border-emerald-400/50'
                      : 'bg-amber-500/[0.12] border-amber-400/50'
                    : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-mono font-extrabold shrink-0 ${
                        cand.rank === 1
                          ? isPredictingOwnTurn
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      #{cand.rank}
                    </span>

                    <span className="font-mono text-sm font-extrabold text-white">
                      {cand.san}
                    </span>

                    <span className="text-[10px] font-mono text-slate-400">
                      ({cand.from}→{cand.to})
                    </span>

                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-amber-200 truncate">
                      {cand.tag}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono font-bold text-emerald-300 tabular-nums">
                      {cand.winProbPercent}% Win
                    </span>
                    <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-black/45 text-slate-200 border border-white/10 tabular-nums">
                      {formatEval(cand.evalWhiteCp, cand.mateInPly)}
                    </span>

                    {canAutoPlay && isPredictingOwnTurn && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onExecuteMove(
                            cand.from,
                            cand.to,
                            (cand.promotion as PieceSymbol | undefined) || undefined
                          );
                        }}
                        title={`Auto-play ${cand.san}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10px] font-extrabold transition-colors"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        Play
                      </button>
                    )}
                  </div>
                </div>

                {/* Continuation Line & Opponent Reply Prediction */}
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] font-mono text-slate-400">
                  <div className="truncate">
                    <span className="text-slate-500 mr-1">Line:</span>
                    <span className="text-slate-300">{cand.pvSan.join(' → ')}</span>
                  </div>
                  {activeCandidate && cand.predictedReply && (
                    <span className="shrink-0 text-rose-300/90">
                      {isPredictingOwnTurn ? 'Opp reply:' : 'Your counter:'}{' '}
                      <strong>{cand.predictedReply.san}</strong>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Shortcut Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-white/[0.06] text-[10px] text-slate-500 font-mono">
        <span className="inline-flex items-center gap-1">
          <Zap className="w-3 h-3 text-emerald-400" />
          SF19 NNUE • Depth {analysis?.depthReached || '...'} • `[` `` ` `]` Stealth
        </span>
        <span className="inline-flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-400" />
          5x Tap Logo / `admin`
        </span>
      </div>
    </div>
  );
};
