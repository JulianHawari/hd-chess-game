export type TimeControlKey = 'bullet_1' | 'blitz_3' | 'blitz_5' | 'rapid_10' | 'unlimited';

export type SidePreference = 'w' | 'b' | 'random';

export interface PlayerSlot {
  token: string;
  socketId: string | null;
  name: string;
  color: 'w' | 'b';
  connected: boolean;
  disconnectedAt: number | null;
}

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  piece: string;
  color: 'w' | 'b';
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
  turn: 'w' | 'b';
  fen: string;
  pgn: string;
  moves: MoveRecord[];
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
  players: {
    w: { name: string; connected: boolean } | null;
    b: { name: string; connected: boolean } | null;
  };
  drawOfferFrom: 'w' | 'b' | null;
  rematchVotes: ('w' | 'b')[];
  gameOver: GameOverInfo | null;
  startedAt: number | null;
  serverNow: number;
  chat: ChatMessage[];
}

