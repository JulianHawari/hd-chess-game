import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Move, Square } from 'chess.js';
import { AnimatePresence, motion } from 'framer-motion';
import { BoardThemeConfig } from '../constants/themes';
import { OracleAnalysisResult, PieceColor, PieceSymbol } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface ChessBoardProps {
  fen: string;
  theme: BoardThemeConfig;
  flipped: boolean;
  interactive: boolean;
  allowedColors: PieceColor[]; // ['w'], ['b'], or ['w', 'b']
  lastMove: { from: string; to: string } | null;
  onMove: (from: string, to: string, promotion?: PieceSymbol) => boolean | void;
  oracleAnalysis?: OracleAnalysisResult | null;
  oracleVisualStyle?: 'arrows' | 'stealth' | 'off';
  oracleFocusedRank?: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToSvgPoint(sq: string, flipped: boolean): { x: number; y: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

function buildArrowCoords(
  fromSq: string,
  toSq: string,
  flipped: boolean,
  shortenEnd = 22
): { x1: number; y1: number; x2: number; y2: number; midX: number; midY: number } {
  const p1 = squareToSvgPoint(fromSq, flipped);
  const p2 = squareToSvgPoint(toSq, flipped);
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const startOffset = 16;
  const x1 = p1.x + (dx / len) * startOffset;
  const y1 = p1.y + (dy / len) * startOffset;
  const x2 = p2.x - (dx / len) * shortenEnd;
  const y2 = p2.y - (dy / len) * shortenEnd;
  return {
    x1,
    y1,
    x2,
    y2,
    midX: (p1.x + p2.x) / 2,
    midY: (p1.y + p2.y) / 2,
  };
}

interface DragState {
  from: Square;
  piece: { type: PieceSymbol; color: PieceColor };
  pointerType: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
  hoverSquare: Square | null;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  theme,
  flipped,
  interactive,
  allowedColors,
  lastMove,
  onMove,
  oracleAnalysis = null,
  oracleVisualStyle = 'off',
  oracleFocusedRank = 1,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: PieceColor;
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const turn = chess.turn();
  const inCheck = chess.inCheck();

  // Clear selection/promotion when FEN changes externally
  useEffect(() => {
    setSelectedSquare(null);
    setDragState(null);
    setPendingPromotion(null);
  }, [fen]);

  // Locate King square when in Check for crimson radial pulse
  const checkedKingSquare = useMemo<Square | null>(() => {
    if (!inCheck) return null;
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = grid[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return p.square;
        }
      }
    }
    return null;
  }, [chess, inCheck, turn]);

  // Legal moves for the active/selected square
  const activeSourceSquare = dragState?.from || selectedSquare;
  const legalMovesForSelected = useMemo<Move[]>(() => {
    if (!activeSourceSquare || !interactive) return [];
    if (!allowedColors.includes(turn)) return [];
    try {
      return chess.moves({ square: activeSourceSquare, verbose: true });
    } catch {
      return [];
    }
  }, [activeSourceSquare, allowedColors, chess, interactive, turn]);

  const legalMoveMap = useMemo(() => {
    const map = new Map<Square, { isCapture: boolean; isPromotion: boolean }>();
    for (const m of legalMovesForSelected) {
      map.set(m.to, {
        isCapture: Boolean(m.captured || m.flags.includes('e')),
        isPromotion: Boolean(m.promotion || m.flags.includes('p')),
      });
    }
    return map;
  }, [legalMovesForSelected]);

  const canControlSquare = useCallback(
    (sq: Square): boolean => {
      if (!interactive) return false;
      if (!allowedColors.includes(turn)) return false;
      const piece = chess.get(sq);
      return Boolean(piece && piece.color === turn);
    },
    [allowedColors, chess, interactive, turn]
  );

  const attemptMove = useCallback(
    (from: Square, to: Square) => {
      const moves = chess.moves({ square: from, verbose: true });
      const matching = moves.filter((m) => m.to === to);
      if (matching.length === 0) return false;

      const isPromo = matching.some((m) => Boolean(m.promotion));
      if (isPromo) {
        const movingPiece = chess.get(from);
        setPendingPromotion({
          from,
          to,
          color: (movingPiece?.color as PieceColor) || turn,
        });
        setSelectedSquare(null);
        return true;
      }

      setSelectedSquare(null);
      onMove(from, to);
      return true;
    },
    [chess, onMove, turn]
  );

  const clientPointToSquare = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      const col = Math.min(7, Math.max(0, Math.floor(relX * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(relY * 8)));

      const file = flipped ? FILES[7 - col] : FILES[col];
      const rank = flipped ? RANKS[7 - row] : RANKS[row];
      return `${file}${rank}` as Square;
    },
    [flipped]
  );

  // Global pointer tracking during drag
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const movedEnough = dragState.isDragging || Math.hypot(dx, dy) > 5;
      const hoverSq = movedEnough ? clientPointToSquare(e.clientX, e.clientY) : null;

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
              isDragging: movedEnough,
              hoverSquare: hoverSq,
            }
          : null
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragState.isDragging) {
        const dropSq = clientPointToSquare(e.clientX, e.clientY);
        if (dropSq && dropSq !== dragState.from) {
          attemptMove(dragState.from, dropSq);
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [attemptMove, clientPointToSquare, dragState]);

  const handleSquarePointerDown = (sq: Square, e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!interactive) return;

    // If a piece is already selected and user clicks a legal destination square, move immediately!
    if (selectedSquare && selectedSquare !== sq && legalMoveMap.has(sq)) {
      e.preventDefault();
      attemptMove(selectedSquare, sq);
      return;
    }

    // If clicking an own controllable piece, select it & initialize smooth drag tracking
    if (canControlSquare(sq)) {
      const piece = chess.get(sq);
      if (!piece) return;

      const pType = e.pointerType || 'mouse';
      setSelectedSquare(sq);
      setDragState({
        from: sq,
        piece: { type: piece.type as PieceSymbol, color: piece.color as PieceColor },
        pointerType: pType,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        isDragging: false,
        hoverSquare: sq,
      });
    } else {
      setSelectedSquare(null);
    }
  };

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const boardSizePx = boardRef.current ? boardRef.current.getBoundingClientRect().width / 8 : 68;

  // Theme-specific subtle texture overlay CSS
  const textureStyle = useMemo<React.CSSProperties>(() => {
    if (theme.textureType === 'carbon') {
      return {
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 2px, transparent 2px, transparent 6px)',
      };
    }
    if (theme.textureType === 'wood') {
      return {
        backgroundImage:
          'repeating-linear-gradient(12deg, rgba(0,0,0,0.03) 0px, rgba(255,255,255,0.02) 3px, rgba(0,0,0,0.025) 7px)',
      };
    }
    if (theme.textureType === 'marble') {
      return {
        backgroundImage:
          'radial-gradient(ellipse at 20% 30%, rgba(255,255,255,0.05) 0%, transparent 55%), radial-gradient(ellipse at 80% 75%, rgba(0,0,0,0.07) 0%, transparent 50%)',
      };
    }
    return {};
  }, [theme.textureType]);

  return (
    <div className="relative flex items-center justify-center w-full aspect-square max-w-[min(94vw,55dvh,640px)] sm:max-w-[min(74vh,640px)] select-none">
      {/* Subtle Ambient Luxury Radial Glow Behind Board */}
      <div
        className="absolute -inset-4 sm:-inset-8 rounded-full blur-2xl pointer-events-none transition-all duration-700"
        style={{ background: theme.ambientGlow }}
      />

      {/* Outer Luxury Bezel Frame */}
      <div
        className={`relative w-full h-full p-1.5 sm:p-3 rounded-xl sm:rounded-2xl bg-[#0D121A]/90 backdrop-blur-xl border ${theme.boardBorder} shadow-[0_24px_70px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.08)]`}
      >
        {/* 8x8 Grid */}
        <div
          ref={boardRef}
          className="relative w-full h-full grid grid-cols-8 grid-rows-8 rounded-xl overflow-hidden ring-1 ring-black/60 touch-none"
        >
          {displayRanks.map((rank, rowIdx) =>
            displayFiles.map((file, colIdx) => {
              const sq = `${file}${rank}` as Square;
              const fileIdx = FILES.indexOf(file);
              const rankIdx = RANKS.indexOf(rank);
              const isLight = (fileIdx + rankIdx) % 2 === 0;

              const piece = chess.get(sq);
              const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
              const isSelected = activeSourceSquare === sq;
              const legalTarget = legalMoveMap.get(sq);
              const isCheckedKing = checkedKingSquare === sq;
              const isDragHover = dragState?.isDragging && dragState.hoverSquare === sq;
              const isHiddenWhileDragging = dragState?.isDragging && dragState.from === sq;

              const showRankCoord = colIdx === 0;
              const showFileCoord = rowIdx === 7;

              return (
                <div
                  key={sq}
                  data-square={sq}
                  onPointerDown={(e) => handleSquarePointerDown(sq, e)}
                  style={{
                    backgroundColor: isLight ? theme.lightSquare : theme.darkSquare,
                    ...textureStyle,
                  }}
                  className={`relative flex items-center justify-center w-full h-full transition-colors duration-100 ${
                    canControlSquare(sq) || legalTarget ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  {/* Last Move Translucent Highlight */}
                  {isLastMove && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundColor: isLight ? theme.lastMoveLight : theme.lastMoveDark,
                      }}
                    />
                  )}

                  {/* Selected Square Highlight */}
                  {isSelected && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: theme.selectedSquare }}
                    />
                  )}

                  {/* Drag Target Hover Ring (Enhanced visibility for mobile touch) */}
                  {isDragHover && (
                    <div
                      className={`absolute inset-0 pointer-events-none z-20 ${
                        legalTarget
                          ? 'ring-[3px] ring-inset ring-amber-300 bg-amber-400/25'
                          : 'ring-2 ring-inset ring-white/40 bg-white/10'
                      }`}
                    />
                  )}

                  {/* Pulsing Crimson Radial Glow Beneath King in Check */}
                  {isCheckedKing && (
                    <div
                      className="absolute inset-0 pointer-events-none animate-pulse z-10"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 54%, rgba(244, 63, 94, 0.92) 0%, rgba(225, 29, 72, 0.62) 44%, rgba(159, 18, 57, 0.0) 76%)',
                      }}
                    />
                  )}

                  {/* Rank Coordinate (1-8) on Left Edge */}
                  {showRankCoord && (
                    <span
                      style={{ color: isLight ? theme.lightCoord : theme.darkCoord }}
                      className="absolute top-1 left-1.5 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none opacity-90 font-sans"
                    >
                      {rank}
                    </span>
                  )}

                  {/* File Coordinate (a-h) on Bottom Edge */}
                  {showFileCoord && (
                    <span
                      style={{ color: isLight ? theme.lightCoord : theme.darkCoord }}
                      className="absolute bottom-1 right-1.5 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none opacity-90 font-sans"
                    >
                      {file}
                    </span>
                  )}

                  {/* Legal Move Indicator: Smooth Centered Dot on Empty Squares */}
                  {legalTarget && !legalTarget.isCapture && !piece && (
                    <div className="w-[28%] h-[28%] rounded-full bg-black/35 ring-2 ring-white/30 backdrop-blur-[1px] pointer-events-none z-20 shadow-sm" />
                  )}

                  {/* Legal Move Indicator: Glowing Corner Brackets & Ring on Capturable Enemy Pieces */}
                  {legalTarget && (legalTarget.isCapture || piece) && (
                    <div className="absolute inset-1 pointer-events-none z-20">
                      <div className="absolute inset-0 rounded-full border-[3px] border-amber-400/75 shadow-[0_0_12px_rgba(251,191,36,0.55)]" />
                      <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-amber-300 rounded-tl-sm" />
                      <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-amber-300 rounded-tr-sm" />
                      <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-amber-300 rounded-bl-sm" />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-amber-300 rounded-br-sm" />
                    </div>
                  )}

                  {/* Ghost Whisper Stealth Cues (Nearly invisible 4px corner shimmer for Local 2P stealth) */}
                  {oracleVisualStyle === 'stealth' &&
                    oracleAnalysis &&
                    oracleAnalysis.fen === fen &&
                    oracleAnalysis.candidates[0] && (
                      <>
                        {oracleAnalysis.candidates[0].from === sq && (
                          <span className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-emerald-300/55 pointer-events-none z-30" />
                        )}
                        {oracleAnalysis.candidates[0].to === sq && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-300/65 pointer-events-none z-30" />
                        )}
                      </>
                    )}

                  {/* HD Staunton Piece SVG */}
                  {piece && !isHiddenWhileDragging && (
                    <motion.div
                      key={`${piece.color}-${piece.type}-${sq}`}
                      initial={{ scale: 0.94 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.12 }}
                      className="relative z-10 w-[86%] h-[86%] flex items-center justify-center"
                    >
                      <ChessPieceSvg
                        type={piece.type as PieceSymbol}
                        color={piece.color as PieceColor}
                      />
                    </motion.div>
                  )}
                </div>
              );
            })
          )}

          {/* Admin Oracle Tactical Vector Arrow Overlay (Purely Client-Side) */}
          {oracleVisualStyle === 'arrows' &&
            oracleAnalysis &&
            oracleAnalysis.fen === fen &&
            oracleAnalysis.candidates.length > 0 && (() => {
              const isMyTurnPrediction = allowedColors.includes(oracleAnalysis.turn);
              const focused =
                oracleAnalysis.candidates.find((c) => c.rank === oracleFocusedRank) ||
                oracleAnalysis.candidates[0];
              const secondary = oracleAnalysis.candidates.find(
                (c) => c.rank !== focused.rank && c.rank <= 2
              );

              const primaryLine = buildArrowCoords(focused.from, focused.to, flipped, 24);
              const secondaryLine = secondary
                ? buildArrowCoords(secondary.from, secondary.to, flipped, 26)
                : null;
              const replyLine = focused.predictedReply
                ? buildArrowCoords(
                    focused.predictedReply.from,
                    focused.predictedReply.to,
                    flipped,
                    25
                  )
                : null;

              const primaryStroke = isMyTurnPrediction ? '#10B981' : '#F59E0B';
              const primaryMarker = isMyTurnPrediction
                ? 'url(#oracle-arrow-emerald)'
                : 'url(#oracle-arrow-amber)';

              return (
                <svg
                  viewBox="0 0 800 800"
                  className="absolute inset-0 w-full h-full pointer-events-none z-30"
                >
                  <defs>
                    <marker
                      id="oracle-arrow-emerald"
                      viewBox="0 0 10 10"
                      refX="5"
                      refY="5"
                      markerWidth="4.2"
                      markerHeight="4.2"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
                    </marker>
                    <marker
                      id="oracle-arrow-amber"
                      viewBox="0 0 10 10"
                      refX="5"
                      refY="5"
                      markerWidth="4.2"
                      markerHeight="4.2"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#F59E0B" />
                    </marker>
                    <marker
                      id="oracle-arrow-cyan"
                      viewBox="0 0 10 10"
                      refX="5"
                      refY="5"
                      markerWidth="3.8"
                      markerHeight="3.8"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#38BDF8" />
                    </marker>
                    <marker
                      id="oracle-arrow-reply"
                      viewBox="0 0 10 10"
                      refX="5"
                      refY="5"
                      markerWidth="3.8"
                      markerHeight="3.8"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#FB7185" />
                    </marker>
                    <filter id="oracle-glow" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow
                        dx="0"
                        dy="2"
                        stdDeviation="4"
                        floodColor="#000000"
                        floodOpacity="0.65"
                      />
                    </filter>
                  </defs>

                  {/* #2 Alternative Candidate Arrow */}
                  {secondaryLine && (
                    <line
                      x1={secondaryLine.x1}
                      y1={secondaryLine.y1}
                      x2={secondaryLine.x2}
                      y2={secondaryLine.y2}
                      stroke="#38BDF8"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeOpacity="0.42"
                      markerEnd="url(#oracle-arrow-cyan)"
                    />
                  )}

                  {/* Predicted Next Reply / Counter-Move Dashed Arrow */}
                  {replyLine && (
                    <line
                      x1={replyLine.x1}
                      y1={replyLine.y1}
                      x2={replyLine.x2}
                      y2={replyLine.y2}
                      stroke="#FB7185"
                      strokeWidth="9"
                      strokeDasharray="16 12"
                      strokeLinecap="round"
                      strokeOpacity="0.68"
                      markerEnd="url(#oracle-arrow-reply)"
                    />
                  )}

                  {/* Primary #1 Best Move Glowing Arrow */}
                  <g filter="url(#oracle-glow)">
                    <line
                      x1={primaryLine.x1}
                      y1={primaryLine.y1}
                      x2={primaryLine.x2}
                      y2={primaryLine.y2}
                      stroke={primaryStroke}
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeOpacity="0.86"
                      markerEnd={primaryMarker}
                    />
                    {/* SAN + Win% Floating Pill on Arrow Midpoint */}
                    <g transform={`translate(${primaryLine.midX}, ${primaryLine.midY})`}>
                      <rect
                        x="-42"
                        y="-15"
                        width="84"
                        height="30"
                        rx="9"
                        fill="#090D14"
                        fillOpacity="0.88"
                        stroke={primaryStroke}
                        strokeWidth="2"
                      />
                      <text
                        x="0"
                        y="5"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="15"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {focused.san} • {focused.winProbPercent}%
                      </text>
                    </g>
                  </g>
                </svg>
              );
            })()}
        </div>

        {/* Glassmorphic Pawn Promotion Modal */}
        <AnimatePresence>
          {pendingPromotion && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 bg-black/65 backdrop-blur-md rounded-2xl flex flex-col items-center justify-center p-4"
              onClick={() => setPendingPromotion(null)}
            >
              <motion.div
                initial={{ scale: 0.9, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-[#111722]/95 border border-white/15 rounded-2xl p-5 shadow-[0_24px_60px_rgba(0,0,0,0.85)] text-center max-w-sm w-full"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-amber-400 mb-1">
                  Pawn Promotion
                </p>
                <h3 className="text-base font-bold text-white mb-4">
                  Choose Your Promotion Piece
                </h3>

                <div className="grid grid-cols-4 gap-2.5">
                  {(
                    [
                      { symbol: 'q', label: 'Queen' },
                      { symbol: 'r', label: 'Rook' },
                      { symbol: 'b', label: 'Bishop' },
                      { symbol: 'n', label: 'Knight' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.symbol}
                      type="button"
                      onClick={() => {
                        const { from, to } = pendingPromotion;
                        setPendingPromotion(null);
                        onMove(from, to, opt.symbol);
                      }}
                      className="group flex flex-col items-center gap-1.5 p-2.5 rounded-xl bg-white/[0.05] hover:bg-amber-400/15 border border-white/10 hover:border-amber-400/50 transition-all"
                    >
                      <div className="w-12 h-12 group-hover:scale-110 transition-transform">
                        <ChessPieceSvg type={opt.symbol} color={pendingPromotion.color} />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-300 group-hover:text-amber-200">
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setPendingPromotion(null)}
                  className="mt-4 text-xs text-slate-400 hover:text-slate-200 transition-colors"
                >
                  Cancel Move
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Floating 60fps Drag Ghost Piece (Lifted above fingertip on mobile touch) */}
      {dragState?.isDragging && (
        <div
          style={{
            position: 'fixed',
            left: dragState.currentX,
            top: dragState.currentY,
            width: boardSizePx * (dragState.pointerType === 'touch' ? 1.24 : 1.08),
            height: boardSizePx * (dragState.pointerType === 'touch' ? 1.24 : 1.08),
            transform:
              dragState.pointerType === 'touch'
                ? 'translate(-50%, -95%)'
                : 'translate(-50%, -55%)',
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        >
          <ChessPieceSvg type={dragState.piece.type} color={dragState.piece.color} />
        </div>
      )}
    </div>
  );
};

