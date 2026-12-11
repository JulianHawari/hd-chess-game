/// <reference lib="webworker" />
import { Chess, Move } from 'chess.js';
import { OracleAnalysisResult, OracleCandidateMove } from '../types/chess';
import { evaluatePositionWhiteCp, PIECE_VALUES } from '../utils/evalEngine';

interface WorkerRequest {
  id: number;
  mode?: 'ai' | 'oracle';
  fen: string;
  elo: number;
  level: number;
}

interface WorkerResponse {
  id: number;
  mode?: 'ai' | 'oracle';
  bestMove: { from: string; to: string; promotion?: string } | null;
  evalCp: number;
  depthReached: number;
  nodesSearched: number;
  openingName?: string;
  oracle?: OracleAnalysisResult;
}

// Built-in Tournament Opening Book:
// Covers Italian Game, Ruy Lopez, Sicilian Defense, French Defense, and Queen's Gambit
// Keyed by normalized FEN prefix: piecePlacement + activeColor + castlingRights
const OPENING_BOOK: Record<string, { san: string; name: string; weight: number }[]> = {
  // Starting position (White)
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq': [
    { san: 'e4', name: "King's Pawn Opening", weight: 55 },
    { san: 'd4', name: "Queen's Pawn Opening", weight: 38 },
    { san: 'Nf3', name: 'Réti Opening', weight: 7 },
  ],

  // Responses to 1. e4 (Sicilian Defense, Open Game e5, French Defense)
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq': [
    { san: 'c5', name: 'Sicilian Defense', weight: 42 },
    { san: 'e5', name: 'Open Game', weight: 38 },
    { san: 'e6', name: 'French Defense', weight: 20 },
  ],

  // After 1. e4 e5 -> 2. Nf3
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': [
    { san: 'Nf3', name: "King's Knight Opening", weight: 90 },
    { san: 'Bc4', name: "Bishop's Opening", weight: 10 },
  ],
  // After 1. e4 e5 2. Nf3 -> 2... Nc6
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': [
    { san: 'Nc6', name: 'Open Game: Nc6', weight: 85 },
    { san: 'Nf6', name: 'Petrov Defense', weight: 15 },
  ],
  // After 1. e4 e5 2. Nf3 Nc6 -> Italian Game (Bc4) or Ruy Lopez (Bb5)
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq': [
    { san: 'Bb5', name: 'Ruy Lopez', weight: 52 },
    { san: 'Bc4', name: 'Italian Game', weight: 48 },
  ],
  // Italian Game: 3. Bc4 Bc5 / Nf6
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
    { san: 'Bc5', name: 'Italian Game: Giuoco Piano', weight: 60 },
    { san: 'Nf6', name: 'Italian Game: Two Knights Defense', weight: 40 },
  ],
  // Giuoco Piano: 4. c3 Nf6 5. d3
  'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq': [
    { san: 'c3', name: 'Italian Game: Giuoco Piano', weight: 65 },
    { san: 'd3', name: 'Italian Game: Giuoco Pianissimo', weight: 35 },
  ],
  'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq': [
    { san: 'Nf6', name: 'Italian Game: Main Line', weight: 100 },
  ],

  // Ruy Lopez: 3. Bb5 a6 / Nf6
  'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
    { san: 'a6', name: 'Ruy Lopez: Morphy Defense', weight: 70 },
    { san: 'Nf6', name: 'Ruy Lopez: Berlin Defense', weight: 30 },
  ],
  'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq': [
    { san: 'Ba4', name: 'Ruy Lopez: Morphy Defense', weight: 85 },
    { san: 'Bxc6', name: 'Ruy Lopez: Exchange Variation', weight: 15 },
  ],
  'r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
    { san: 'Nf6', name: 'Ruy Lopez: Closed', weight: 100 },
  ],
  'r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R w KQkq': [
    { san: 'O-O', name: 'Ruy Lopez: Main Line', weight: 100 },
  ],

  // Sicilian Defense: 1. e4 c5 -> 2. Nf3
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': [
    { san: 'Nf3', name: 'Sicilian Defense: Open', weight: 80 },
    { san: 'Nc3', name: 'Sicilian Defense: Closed', weight: 20 },
  ],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': [
    { san: 'd6', name: 'Sicilian Defense: Najdorf/Dragon Setup', weight: 45 },
    { san: 'Nc6', name: 'Sicilian Defense: Classical', weight: 35 },
    { san: 'e6', name: 'Sicilian Defense: Kan/Taimanov', weight: 20 },
  ],
  'rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq': [
    { san: 'd4', name: 'Sicilian Defense: Open', weight: 100 },
  ],
  'rnbqkbnr/pp2pppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq': [
    { san: 'Nxd4', name: 'Sicilian Defense: Open', weight: 100 },
  ],
  'rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq': [
    { san: 'Nf6', name: 'Sicilian Defense: Main Line', weight: 100 },
  ],
  'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq': [
    { san: 'Nc3', name: 'Sicilian Defense: Open', weight: 100 },
  ],
  'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq': [
    { san: 'a6', name: 'Sicilian Defense: Najdorf Variation', weight: 65 },
    { san: 'g6', name: 'Sicilian Defense: Dragon Variation', weight: 35 },
  ],

  // French Defense: 1. e4 e6 -> 2. d4 d5
  'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': [
    { san: 'd4', name: 'French Defense', weight: 90 },
    { san: 'Nf3', name: 'French Defense: Knight Variation', weight: 10 },
  ],
  'rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq': [
    { san: 'd5', name: 'French Defense', weight: 100 },
  ],
  'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq': [
    { san: 'Nc3', name: 'French Defense: Paulsen/Winawer', weight: 50 },
    { san: 'Nd2', name: 'French Defense: Tarrasch Variation', weight: 30 },
    { san: 'e5', name: 'French Defense: Advance Variation', weight: 20 },
  ],

  // Queen's Gambit: 1. d4 d5 2. c4
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq': [
    { san: 'd5', name: "Queen's Pawn Game", weight: 58 },
    { san: 'Nf6', name: 'Indian Defense', weight: 42 },
  ],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq': [
    { san: 'c4', name: "Queen's Gambit", weight: 80 },
    { san: 'Bf4', name: 'London System', weight: 20 },
  ],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq': [
    { san: 'e6', name: "Queen's Gambit Declined", weight: 55 },
    { san: 'c6', name: 'Slav Defense', weight: 30 },
    { san: 'dxc4', name: "Queen's Gambit Accepted", weight: 15 },
  ],
  'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq': [
    { san: 'Nc3', name: "Queen's Gambit Declined", weight: 75 },
    { san: 'Nf3', name: "Queen's Gambit Declined", weight: 25 },
  ],
  'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq': [
    { san: 'Nf6', name: "Queen's Gambit Declined: Orthodox", weight: 100 },
  ],
};

function normalizeFenBookKey(fen: string): string {
  return fen.split(' ').slice(0, 3).join(' ');
}

function lookupOpeningBook(
  chess: Chess,
  elo: number
): { move: Move; name: string } | null {
  // Scale probability of following opening book by ELO (400 -> 25%, 1200 -> 75%, 1800+ -> 100%)
  const bookChance = Math.min(1, Math.max(0.25, (elo - 200) / 1500));
  if (Math.random() > bookChance) return null;

  const key = normalizeFenBookKey(chess.fen());
  const entries = OPENING_BOOK[key];
  if (!entries || entries.length === 0) return null;

  const legalMoves = chess.moves({ verbose: true });
  const validCandidates = entries
    .map((entry) => {
      const found = legalMoves.find((m) => m.san === entry.san);
      return found ? { move: found, name: entry.name, weight: entry.weight } : null;
    })
    .filter((x): x is { move: Move; name: string; weight: number } => x !== null);

  if (validCandidates.length === 0) return null;

  const totalWeight = validCandidates.reduce((acc, c) => acc + c.weight, 0);
  let r = Math.random() * totalWeight;
  for (const cand of validCandidates) {
    r -= cand.weight;
    if (r <= 0) return { move: cand.move, name: cand.name };
  }
  return { move: validCandidates[0].move, name: validCandidates[0].name };
}

/** MVV-LVA (Most Valuable Victim - Least Valuable Attacker) move score for Alpha-Beta ordering */
function scoreMoveForOrdering(move: Move, killerMoveUci?: string): number {
  let score = 0;
  const uci = `${move.from}${move.to}${move.promotion || ''}`;
  if (killerMoveUci && uci === killerMoveUci) {
    score += 9000;
  }
  if (move.captured) {
    const victimVal = PIECE_VALUES[move.captured] || 100;
    const attackerVal = PIECE_VALUES[move.piece] || 100;
    score += 10000 + victimVal * 10 - attackerVal;
  }
  if (move.promotion) {
    score += 8000 + (PIECE_VALUES[move.promotion] || 900);
  }
  if (move.san.includes('+')) {
    score += 450;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    score += 300;
  }
  return score;
}

function orderMoves(moves: Move[], preferredUci?: string): Move[] {
  return moves
    .map((m) => ({ m, s: scoreMoveForOrdering(m, preferredUci) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

let nodesSearched = 0;
let searchDeadline = 0;
let searchAborted = false;

/** Side-relative static evaluation */
function evaluateRelative(chess: Chess): number {
  const whiteCp = evaluatePositionWhiteCp(chess);
  return chess.turn() === 'w' ? whiteCp : -whiteCp;
}

/** Quiescence Search to prevent horizon-effect tactical blunders */
function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  qDepthLeft: number
): number {
  nodesSearched++;
  if ((nodesSearched & 1023) === 0 && performance.now() > searchDeadline) {
    searchAborted = true;
    return evaluateRelative(chess);
  }

  const standPat = evaluateRelative(chess);
  if (chess.isGameOver() || qDepthLeft <= 0) {
    return standPat;
  }

  // If in check, we must search all legal evasions, not stand pat
  const inCheck = chess.inCheck();
  if (!inCheck) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  }

  const allMoves = chess.moves({ verbose: true });
  const tacticalMoves = inCheck
    ? orderMoves(allMoves)
    : orderMoves(allMoves.filter((m) => Boolean(m.captured || m.promotion)));

  for (const move of tacticalMoves) {
    // Delta pruning when not in check
    if (!inCheck && !move.promotion && move.captured) {
      const gain = (PIECE_VALUES[move.captured] || 100) + 200;
      if (standPat + gain < alpha) continue;
    }

    chess.move(move);
    const score = -quiescence(chess, -beta, -alpha, qDepthLeft - 1);
    chess.undo();

    if (searchAborted) return alpha;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

/** Negamax with Alpha-Beta Pruning */
function negamax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  plyFromRoot: number,
  maxQuiescenceDepth: number
): number {
  nodesSearched++;
  if ((nodesSearched & 511) === 0 && performance.now() > searchDeadline) {
    searchAborted = true;
    return evaluateRelative(chess);
  }

  if (chess.isCheckmate()) {
    // Prefer faster checkmates
    return -99000 + plyFromRoot * 20;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial()) {
    return 0;
  }

  if (depth <= 0) {
    if (maxQuiescenceDepth <= 0) {
      return evaluateRelative(chess);
    }
    return quiescence(chess, alpha, beta, maxQuiescenceDepth);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  let bestScore = -Infinity;

  for (const move of moves) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -beta, -alpha, plyFromRoot + 1, maxQuiescenceDepth);
    chess.undo();

    if (searchAborted) return bestScore === -Infinity ? alpha : bestScore;

    if (score > bestScore) bestScore = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }

  return bestScore;
}

function getSearchParams(elo: number, level: number): {
  maxDepth: number;
  qDepth: number;
  noiseCp: number;
  timeBudgetMs: number;
} {
  // Smooth mapping from Level 1..10 (ELO 400..2200) -> Depth 1..5 + Quiescence + Noise
  if (level <= 1 || elo <= 500) {
    return { maxDepth: 1, qDepth: 0, noiseCp: 240, timeBudgetMs: 300 };
  }
  if (level === 2 || elo <= 700) {
    return { maxDepth: 1, qDepth: 2, noiseCp: 165, timeBudgetMs: 400 };
  }
  if (level === 3 || elo <= 900) {
    return { maxDepth: 2, qDepth: 2, noiseCp: 115, timeBudgetMs: 500 };
  }
  if (level === 4 || elo <= 1100) {
    return { maxDepth: 2, qDepth: 4, noiseCp: 75, timeBudgetMs: 650 };
  }
  if (level === 5 || elo <= 1300) {
    return { maxDepth: 3, qDepth: 4, noiseCp: 48, timeBudgetMs: 850 };
  }
  if (level === 6 || elo <= 1500) {
    return { maxDepth: 3, qDepth: 5, noiseCp: 26, timeBudgetMs: 1000 };
  }
  if (level === 7 || elo <= 1700) {
    return { maxDepth: 4, qDepth: 5, noiseCp: 14, timeBudgetMs: 1250 };
  }
  if (level === 8 || elo <= 1900) {
    return { maxDepth: 4, qDepth: 6, noiseCp: 6, timeBudgetMs: 1450 };
  }
  if (level === 9 || elo <= 2050) {
    return { maxDepth: 5, qDepth: 6, noiseCp: 2, timeBudgetMs: 1650 };
  }
  // Level 10 / Grandmaster 2200
  return { maxDepth: 5, qDepth: 6, noiseCp: 0, timeBudgetMs: 1900 };
}

function gaussianNoise(scaleCp: number): number {
  if (scaleCp <= 0) return 0;
  // Box-Muller approximation using sum of 3 uniforms for natural bell-shaped human variance
  const u = (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
  return u * 2 * scaleCp;
}

function cpToWinPercent(relativeCp: number): number {
  if (relativeCp > 90000) return 99.9;
  if (relativeCp < -90000) return 0.1;
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * relativeCp)) - 1);
  return Math.max(1, Math.min(99, Math.round(prob)));
}

/** Extract Principal Variation (best reply & follow-ups) up to `plies` ahead */
function extractContinuationPV(
  chess: Chess,
  plies: number
): {
  reply: { san: string; from: string; to: string; promotion?: string } | null;
  pvSan: string[];
} {
  const pvSan: string[] = [];
  let reply: { san: string; from: string; to: string; promotion?: string } | null = null;
  const pushedCount = { val: 0 };

  for (let p = 0; p < plies; p++) {
    if (chess.isGameOver()) break;
    const legal = orderMoves(chess.moves({ verbose: true }));
    if (legal.length === 0) break;

    let bestMove = legal[0];
    let bestScore = -Infinity;
    const searchDepth = p === 0 ? 2 : 1;

    for (const m of legal) {
      chess.move(m);
      const score = -negamax(chess, searchDepth - 1, -Infinity, Infinity, p + 2, 3);
      chess.undo();
      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
    }

    const applied = chess.move(bestMove);
    if (!applied) break;
    pushedCount.val++;
    pvSan.push(applied.san);
    if (p === 0) {
      reply = {
        san: applied.san,
        from: applied.from,
        to: applied.to,
        promotion: applied.promotion,
      };
    }
  }

  for (let i = 0; i < pushedCount.val; i++) {
    chess.undo();
  }

  return { reply, pvSan };
}

function classifyOracleMove(move: Move, relativeScore: number, bookName?: string): string {
  if (relativeScore > 98980) return 'Checkmate!';
  if (relativeScore > 90000) return 'Forced Mate';
  if (bookName) return `Book: ${bookName}`;
  if (move.promotion) return 'Promotion';
  if (move.captured) return 'Wins Material';
  if (move.san.includes('+')) return 'Tactical Check';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'King Safety';
  return 'Best Positional';
}

function runOracleAnalysis(id: number, fen: string): WorkerResponse {
  const chess = new Chess(fen);
  const turn = chess.turn();
  const legalMoves = chess.moves({ verbose: true });

  if (legalMoves.length === 0) {
    return {
      id,
      mode: 'oracle',
      bestMove: null,
      evalCp: evaluatePositionWhiteCp(chess),
      depthReached: 0,
      nodesSearched: 0,
      oracle: {
        fen,
        turn,
        candidates: [],
        depthReached: 0,
        nodesSearched: 0,
      },
    };
  }

  const key = normalizeFenBookKey(fen);
  const bookEntries = OPENING_BOOK[key] || [];
  const bookMap = new Map<string, string>();
  for (const b of bookEntries) {
    bookMap.set(b.san, b.name);
  }

  nodesSearched = 0;
  searchAborted = false;
  searchDeadline = performance.now() + 950;

  // Score every root move using Iterative Deepening up to Depth 4 + Full Quiescence
  const scoredMap = new Map<string, { move: Move; relScore: number }>();
  for (const m of legalMoves) {
    const uci = `${m.from}${m.to}${m.promotion || ''}`;
    scoredMap.set(uci, { move: m, relScore: -Infinity });
  }

  let completedDepth = 1;
  const maxOracleDepth = legalMoves.length <= 14 ? 5 : 4;

  for (let d = 1; d <= maxOracleDepth; d++) {
    const ordered = [...scoredMap.values()]
      .sort((a, b) => {
        if (d === 1) return scoreMoveForOrdering(b.move) - scoreMoveForOrdering(a.move);
        return b.relScore - a.relScore;
      })
      .map((x) => x.move);

    const iterScores = new Map<string, number>();

    for (const move of ordered) {
      chess.move(move);
      // Slight book bonus on tie-breaks so Grandmaster theory rises naturally
      const bookBonus = bookMap.has(move.san) ? 18 : 0;
      const rawScore = -negamax(chess, d - 1, -Infinity, Infinity, 1, 5) + bookBonus;
      chess.undo();

      if (searchAborted && d > 1) break;
      const uci = `${move.from}${move.to}${move.promotion || ''}`;
      iterScores.set(uci, rawScore);
    }

    if (!searchAborted || d === 1) {
      for (const [uci, sc] of iterScores.entries()) {
        const entry = scoredMap.get(uci);
        if (entry) entry.relScore = sc;
      }
      completedDepth = d;
    } else {
      break;
    }
  }

  const sorted = [...scoredMap.values()].sort((a, b) => b.relScore - a.relScore);
  const topThree = sorted.slice(0, 3);

  // Give generous deadline to extract crisp 3-ply continuation PV for top 3 candidates
  searchAborted = false;
  searchDeadline = performance.now() + 350;

  const candidates: OracleCandidateMove[] = topThree.map((item, idx) => {
    const { move, relScore } = item;
    chess.move(move);
    const { reply, pvSan } = extractContinuationPV(chess, 3);
    chess.undo();

    const evalWhiteCp =
      Math.abs(relScore) > 90000
        ? turn === 'w'
          ? relScore
          : -relScore
        : turn === 'w'
        ? relScore
        : -relScore;

    let mateInPly: number | null = null;
    if (Math.abs(relScore) > 90000) {
      const dist = Math.max(1, Math.round((99000 - Math.abs(relScore)) / 20));
      mateInPly = relScore > 0 ? Math.ceil(dist / 2) : -Math.ceil(dist / 2);
    }

    return {
      rank: idx + 1,
      san: move.san,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      evalWhiteCp,
      winProbPercent: cpToWinPercent(relScore),
      mateInPly,
      tag: classifyOracleMove(move, relScore, bookMap.get(move.san)),
      predictedReply: reply,
      pvSan: [move.san, ...pvSan],
    };
  });

  const primary = candidates[0];
  return {
    id,
    mode: 'oracle',
    bestMove: primary
      ? { from: primary.from, to: primary.to, promotion: primary.promotion }
      : null,
    evalCp: primary ? primary.evalWhiteCp : evaluatePositionWhiteCp(chess),
    depthReached: completedDepth,
    nodesSearched,
    oracle: {
      fen,
      turn,
      candidates,
      depthReached: completedDepth,
      nodesSearched,
    },
  };
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, mode, fen, elo, level } = event.data;

  if (mode === 'oracle') {
    self.postMessage(runOracleAnalysis(id, fen));
    return;
  }

  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });

  if (legalMoves.length === 0) {
    const resp: WorkerResponse = {
      id,
      bestMove: null,
      evalCp: evaluatePositionWhiteCp(chess),
      depthReached: 0,
      nodesSearched: 0,
    };
    self.postMessage(resp);
    return;
  }

  // 1. Check Opening Book first
  const bookHit = lookupOpeningBook(chess, elo);
  if (bookHit) {
    chess.move(bookHit.move);
    const evalAfter = evaluatePositionWhiteCp(chess);
    chess.undo();

    const resp: WorkerResponse = {
      id,
      bestMove: {
        from: bookHit.move.from,
        to: bookHit.move.to,
        promotion: bookHit.move.promotion,
      },
      evalCp: evalAfter,
      depthReached: 0,
      nodesSearched: 1,
      openingName: bookHit.name,
    };
    self.postMessage(resp);
    return;
  }

  // 2. Iterative Deepening Alpha-Beta Search with Quiescence & Controlled ELO Noise
  const { maxDepth, qDepth, noiseCp, timeBudgetMs } = getSearchParams(elo, level);
  nodesSearched = 0;
  searchAborted = false;
  searchDeadline = performance.now() + timeBudgetMs;

  let chosenMove: Move = legalMoves[0];
  let bestRootScore = -Infinity;
  let completedDepth = 1;
  let preferredUci: string | undefined;

  // Pre-generate consistent per-move human evaluation noise for this turn so iterative deepening stays coherent
  const moveNoiseMap = new Map<string, number>();
  for (const m of legalMoves) {
    const uci = `${m.from}${m.to}${m.promotion || ''}`;
    moveNoiseMap.set(uci, gaussianNoise(noiseCp));
  }

  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    let alpha = -Infinity;
    const beta = Infinity;
    let iterBestMove: Move = chosenMove;
    let iterBestScore = -Infinity;

    const ordered = orderMoves(legalMoves, preferredUci);

    for (const move of ordered) {
      chess.move(move);
      const rawScore = -negamax(chess, currentDepth - 1, -beta, -alpha, 1, qDepth);
      chess.undo();

      if (searchAborted && currentDepth > 1) {
        break;
      }

      const uci = `${move.from}${move.to}${move.promotion || ''}`;
      // Never add noise that masks a forced checkmate!
      const isMateScore = Math.abs(rawScore) > 90000;
      const noisyScore = isMateScore ? rawScore : rawScore + (moveNoiseMap.get(uci) || 0);

      if (noisyScore > iterBestScore) {
        iterBestScore = noisyScore;
        iterBestMove = move;
      }
      if (noisyScore > alpha) {
        alpha = noisyScore;
      }
    }

    if (!searchAborted || currentDepth === 1) {
      chosenMove = iterBestMove;
      bestRootScore = iterBestScore;
      completedDepth = currentDepth;
      preferredUci = `${chosenMove.from}${chosenMove.to}${chosenMove.promotion || ''}`;
    } else {
      break;
    }

    // Early exit if forced checkmate found or only 1 legal move
    if (legalMoves.length === 1 || Math.abs(bestRootScore) > 95000) {
      break;
    }
  }

  // Compute clean White-perspective centipawn evaluation after chosen move
  chess.move(chosenMove);
  const evalWhiteCp = evaluatePositionWhiteCp(chess);
  chess.undo();

  const response: WorkerResponse = {
    id,
    bestMove: {
      from: chosenMove.from,
      to: chosenMove.to,
      promotion: chosenMove.promotion,
    },
    evalCp: evalWhiteCp,
    depthReached: completedDepth,
    nodesSearched,
  };

  self.postMessage(response);
};

