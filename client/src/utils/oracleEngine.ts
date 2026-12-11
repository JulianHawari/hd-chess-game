import { Chess, Move } from 'chess.js';
import { OracleAnalysisResult, OracleCandidateMove } from '../types/chess';

interface ParsedPvInfo {
  multipv: number;
  depth: number;
  nodes: number;
  scoreType: 'cp' | 'mate';
  scoreValue: number;
  isBound: boolean;
  pvUci: string[];
}

interface PendingSearch {
  reqId: number;
  fen: string;
  onUpdate: (result: OracleAnalysisResult, isFinal: boolean) => void;
}

function cpToWinPercent(relativeCp: number): number {
  if (relativeCp > 90000) return 99.9;
  if (relativeCp < -90000) return 0.1;
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * relativeCp)) - 1);
  return Math.max(1, Math.min(99, Math.round(prob)));
}

function classifyMove(move: Move, scoreType: 'cp' | 'mate', scoreValue: number): string {
  if (scoreType === 'mate') {
    if (scoreValue === 1) return 'Checkmate!';
    if (scoreValue > 0) return `Mate in ${scoreValue}`;
    return 'Forced Defense';
  }
  if (move.promotion) return 'Promotion';
  if (move.captured) return 'Wins Material';
  if (move.san.includes('+')) return 'Tactical Check';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'King Safety';
  if (scoreValue >= 200) return 'Winning Advantage';
  return 'Best Positional';
}

function parseUciInfoLine(line: string): ParsedPvInfo | null {
  if (!line.startsWith('info ') || !line.includes(' pv ') || !line.includes(' score ')) {
    return null;
  }

  const tokens = line.split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let nodes = 0;
  let scoreType: 'cp' | 'mate' | null = null;
  let scoreValue = 0;
  let isBound = false;
  let pvUci: string[] = [];

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === 'depth' && i + 1 < tokens.length) {
      depth = parseInt(tokens[++i], 10) || 0;
    } else if (tok === 'multipv' && i + 1 < tokens.length) {
      multipv = parseInt(tokens[++i], 10) || 1;
    } else if (tok === 'nodes' && i + 1 < tokens.length) {
      nodes = parseInt(tokens[++i], 10) || 0;
    } else if (tok === 'score' && i + 2 < tokens.length) {
      const kind = tokens[++i];
      const val = parseInt(tokens[++i], 10);
      if ((kind === 'cp' || kind === 'mate') && !Number.isNaN(val)) {
        scoreType = kind;
        scoreValue = val;
      }
      if (i + 1 < tokens.length && (tokens[i + 1] === 'lowerbound' || tokens[i + 1] === 'upperbound')) {
        isBound = true;
      }
    } else if (tok === 'pv') {
      pvUci = tokens.slice(i + 1);
      break;
    }
  }

  if (!scoreType || pvUci.length === 0 || depth <= 0) {
    return null;
  }

  return {
    multipv,
    depth,
    nodes,
    scoreType,
    scoreValue,
    isBound,
    pvUci,
  };
}

function buildOracleResult(
  fen: string,
  pvMap: Map<number, ParsedPvInfo>
): OracleAnalysisResult | null {
  if (pvMap.size === 0) return null;

  const baseChess = new Chess(fen);
  const turn = baseChess.turn();
  const sortedEntries = [...pvMap.values()]
    .sort((a, b) => a.multipv - b.multipv)
    .slice(0, 3);

  let maxDepth = 0;
  let maxNodes = 0;
  const candidates: OracleCandidateMove[] = [];

  for (let idx = 0; idx < sortedEntries.length; idx++) {
    const info = sortedEntries[idx];
    if (info.depth > maxDepth) maxDepth = info.depth;
    if (info.nodes > maxNodes) maxNodes = info.nodes;

    const tempChess = new Chess(fen);
    const firstUci = info.pvUci[0];
    if (!firstUci || firstUci.length < 4) continue;

    let firstMove: Move;
    try {
      firstMove = tempChess.move({
        from: firstUci.slice(0, 2),
        to: firstUci.slice(2, 4),
        promotion: firstUci.length > 4 ? firstUci[4] : undefined,
      });
    } catch {
      continue;
    }

    const pvSan: string[] = [firstMove.san];
    let predictedReply: OracleCandidateMove['predictedReply'] = null;

    const maxPvPlies = Math.min(info.pvUci.length, 5);
    for (let p = 1; p < maxPvPlies; p++) {
      const uci = info.pvUci[p];
      if (!uci || uci.length < 4) break;
      try {
        const m = tempChess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        pvSan.push(m.san);
        if (p === 1) {
          predictedReply = {
            san: m.san,
            from: m.from,
            to: m.to,
            promotion: m.promotion,
          };
        }
      } catch {
        break;
      }
    }

    const relCp =
      info.scoreType === 'mate'
        ? info.scoreValue > 0
          ? 99000 - Math.abs(info.scoreValue) * 20
          : -99000 + Math.abs(info.scoreValue) * 20
        : info.scoreValue;

    const evalWhiteCp = turn === 'w' ? relCp : -relCp;
    const mateInPly = info.scoreType === 'mate' ? info.scoreValue : null;

    candidates.push({
      rank: idx + 1,
      san: firstMove.san,
      from: firstMove.from,
      to: firstMove.to,
      promotion: firstMove.promotion,
      evalWhiteCp,
      winProbPercent: cpToWinPercent(relCp),
      mateInPly,
      tag: classifyMove(firstMove, info.scoreType, info.scoreValue),
      predictedReply,
      pvSan,
    });
  }

  if (candidates.length === 0) return null;

  return {
    fen,
    turn,
    candidates,
    depthReached: maxDepth,
    nodesSearched: maxNodes,
  };
}

/**
 * Persistent Stockfish 19 NNUE WASM client for the Admin Oracle.
 * Maintains a warm hash table across moves and streams MultiPV=3 analysis.
 */
export class StockfishOracleEngine {
  private worker: Worker | null = null;
  private isReady = false;
  private isSearching = false;
  private activeSearch: PendingSearch | null = null;
  private queuedSearch: PendingSearch | null = null;
  private pvMap = new Map<number, ParsedPvInfo>();
  private lastStreamAt = 0;

  private ensureWorker(): void {
    if (this.worker) return;

    const w = new Worker('/engine/stockfish-19-lite-single.js');
    this.worker = w;

    w.onmessage = (event: MessageEvent<string>) => {
      const line = typeof event.data === 'string' ? event.data.trim() : '';
      if (!line) return;

      if (line === 'uciok') {
        w.postMessage('setoption name Hash value 64');
        w.postMessage('setoption name MultiPV value 3');
        w.postMessage('setoption name Skill Level value 20');
        w.postMessage('isready');
        return;
      }

      if (line === 'readyok') {
        this.isReady = true;
        if (this.queuedSearch && !this.isSearching) {
          const next = this.queuedSearch;
          this.queuedSearch = null;
          this.startSearch(next);
        }
        return;
      }

      if (line.startsWith('info ') && this.activeSearch) {
        const parsed = parseUciInfoLine(line);
        if (!parsed) return;

        const existing = this.pvMap.get(parsed.multipv);
        // Prefer higher depth, or exact score over bound at same depth
        if (
          !existing ||
          parsed.depth > existing.depth ||
          (parsed.depth === existing.depth && (!parsed.isBound || existing.isBound))
        ) {
          this.pvMap.set(parsed.multipv, parsed);
        }

        // Stream live progressive updates to HUD once we pass depth 7
        const now = performance.now();
        if (parsed.depth >= 7 && now - this.lastStreamAt >= 180) {
          const result = buildOracleResult(this.activeSearch.fen, this.pvMap);
          if (result) {
            this.lastStreamAt = now;
            this.activeSearch.onUpdate(result, false);
          }
        }
        return;
      }

      if (line.startsWith('bestmove')) {
        const finished = this.activeSearch;
        this.isSearching = false;
        this.activeSearch = null;

        if (finished && !this.queuedSearch) {
          let finalResult = buildOracleResult(finished.fen, this.pvMap);
          if (!finalResult) {
            const bmMatch = line.match(/^bestmove\s+(\S+)/);
            const uci = bmMatch?.[1];
            const tempChess = new Chess(finished.fen);
            const turn = tempChess.turn();
            const candidates: OracleCandidateMove[] = [];
            if (uci && uci !== '(none)' && uci.length >= 4) {
              try {
                const m = tempChess.move({
                  from: uci.slice(0, 2),
                  to: uci.slice(2, 4),
                  promotion: uci.length > 4 ? uci[4] : undefined,
                });
                candidates.push({
                  rank: 1,
                  san: m.san,
                  from: m.from,
                  to: m.to,
                  promotion: m.promotion,
                  evalWhiteCp: 0,
                  winProbPercent: 50,
                  mateInPly: null,
                  tag: 'Forced Move',
                  predictedReply: null,
                  pvSan: [m.san],
                });
              } catch {
                // ignore invalid bestmove
              }
            }
            finalResult = {
              fen: finished.fen,
              turn,
              candidates,
              depthReached: 1,
              nodesSearched: 1,
            };
          }
          finished.onUpdate(finalResult, true);
        }

        if (this.queuedSearch) {
          const next = this.queuedSearch;
          this.queuedSearch = null;
          this.startSearch(next);
        }
      }
    };

    w.postMessage('uci');
  }

  private startSearch(search: PendingSearch): void {
    if (!this.worker || !this.isReady) {
      this.queuedSearch = search;
      return;
    }

    this.isSearching = true;
    this.activeSearch = search;
    this.pvMap.clear();
    this.lastStreamAt = 0;

    this.worker.postMessage(`position fen ${search.fen}`);
    // 1400ms movetime with Stockfish 19 NNUE + 64MB Hash reaches Depth 16-22+
    this.worker.postMessage('go movetime 1400');
  }

  public analyze(
    reqId: number,
    fen: string,
    onUpdate: (result: OracleAnalysisResult, isFinal: boolean) => void
  ): void {
    const chess = new Chess(fen);
    if (chess.isGameOver() || chess.moves().length === 0) {
      onUpdate(
        {
          fen,
          turn: chess.turn(),
          candidates: [],
          depthReached: 0,
          nodesSearched: 0,
        },
        true
      );
      return;
    }

    this.ensureWorker();

    const search: PendingSearch = { reqId, fen, onUpdate };

    if (!this.isReady) {
      this.queuedSearch = search;
      return;
    }

    if (this.isSearching) {
      this.queuedSearch = search;
      this.worker?.postMessage('stop');
      return;
    }

    this.startSearch(search);
  }

  public stop(): void {
    this.queuedSearch = null;
    if (this.isSearching) {
      this.worker?.postMessage('stop');
    }
  }

  public destroy(): void {
    this.queuedSearch = null;
    this.activeSearch = null;
    this.isSearching = false;
    this.isReady = false;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
