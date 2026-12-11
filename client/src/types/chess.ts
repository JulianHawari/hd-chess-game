export type GameMode = 'lobby' | 'online' | 'ai' | 'local';

export type BoardThemeId = 'obsidian' | 'walnut' | 'emerald' | 'marble';

export type TimeControlKey = 'bullet_1' | 'blitz_3' | 'blitz_5' | 'rapid_10' | 'unlimited';

export type SidePreference = 'w' | 'b' | 'random';

export type PieceSymbol = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PieceColor = 'w' | 'b';

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  piece: string;
  color: PieceColor;
  captured?: string;
  promotion?: string;
  fen: string;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderColor: 'w' | 'b' | 'system';
  content: string;
  isEmote?: boolean;
  timestamp: number;
}

export interface GameOverInfo {
  winner: 'w' | 'b' | 'draw';
  reason:
    | 'checkmate'
    | 'timeout'
    | 'resignation'
    | 'stalemate'
    | 'draw_agreement'
    | 'insufficient_material'
    | 'threefold_repetition'
    | 'fifty_move_rule'
    | 'abandonment';
  endedAt: number;
}

export interface RoomPublicState {
  roomCode: string;
  status: 'waiting' | 'playing' | 'finished';
  timeControl: TimeControlKey;
  initialTimeMs: number | null;
  whiteTimeMs: number | null;
  blackTimeMs: number | null;
  turn: PieceColor;
  fen: string;
  pgn: string;
  moves: MoveRecord[];
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
  players: {
    w: { name: string; connected: boolean } | null;
    b: { name: string; connected: boolean } | null;
  };
  drawOfferFrom: PieceColor | null;
  rematchVotes: PieceColor[];
  gameOver: GameOverInfo | null;
  startedAt: number | null;
  serverNow: number;
  chat: ChatMessage[];
}

export interface AIDifficultyPreset {
  id: string;
  label: string;
  elo: number;
  level: number;
  tagline: string;
}

export interface OracleCandidateMove {
  rank: number;
  san: string;
  from: string;
  to: string;
  promotion?: string;
  evalWhiteCp: number;
  winProbPercent: number;
  mateInPly?: number | null;
  tag: string;
  predictedReply: {
    san: string;
    from: string;
    to: string;
    promotion?: string;
  } | null;
  pvSan: string[];
}

export interface OracleAnalysisResult {
  fen: string;
  turn: PieceColor;
  candidates: OracleCandidateMove[];
  depthReached: number;
  nodesSearched: number;
}


