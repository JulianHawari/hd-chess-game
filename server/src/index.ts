import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import { Chess } from 'chess.js';
import {
  ChatMessage,
  GameOverInfo,
  MoveRecord,
  PlayerSlot,
  RoomPublicState,
  SidePreference,
  TimeControlKey,
} from './types.js';

const PORT = Number(process.env.PORT || 3001);

const TIME_CONTROL_MS: Record<TimeControlKey, number | null> = {
  bullet_1: 60 * 1000,
  blitz_3: 3 * 60 * 1000,
  blitz_5: 5 * 60 * 1000,
  rapid_10: 10 * 60 * 1000,
  unlimited: null,
};

interface InternalRoom {
  roomCode: string;
  chess: Chess;
  status: 'waiting' | 'playing' | 'finished';
  timeControl: TimeControlKey;
  hostSidePref: SidePreference;
  initialTimeMs: number | null;
  whiteTimeMs: number | null;
  blackTimeMs: number | null;
  lastClockUpdateAt: number | null;
  players: {
    w: PlayerSlot | null;
    b: PlayerSlot | null;
  };
  moves: MoveRecord[];
  lastMove: { from: string; to: string } | null;
  drawOfferFrom: 'w' | 'b' | null;
  rematchVotes: Set<'w' | 'b'>;
  gameOver: GameOverInfo | null;
  startedAt: number | null;
  createdAt: number;
  chat: ChatMessage[];
}

const rooms = new Map<string, InternalRoom>();
const socketToRoom = new Map<string, { roomCode: string; token: string }>();

function normalizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^CH-\d{4}$/.test(cleaned)) return cleaned;
  if (/^CH\d{4}$/.test(cleaned)) return `CH-${cleaned.slice(2)}`;
  if (/^\d{4}$/.test(cleaned)) return `CH-${cleaned}`;
  return cleaned;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `CH-${num}`;
    if (!rooms.has(code)) return code;
  }
  return `CH-${Date.now().toString().slice(-4)}`;
}

function syncClocks(room: InternalRoom, now = Date.now()): void {
  if (room.status !== 'playing' || room.initialTimeMs === null || room.lastClockUpdateAt === null) {
    return;
  }
  const elapsed = Math.max(0, now - room.lastClockUpdateAt);
  room.lastClockUpdateAt = now;
  const activeTurn = room.chess.turn();
  if (activeTurn === 'w' && room.whiteTimeMs !== null) {
    room.whiteTimeMs = Math.max(0, room.whiteTimeMs - elapsed);
    if (room.whiteTimeMs <= 0) {
      finishGame(room, 'b', 'timeout', now);
    }
  } else if (activeTurn === 'b' && room.blackTimeMs !== null) {
    room.blackTimeMs = Math.max(0, room.blackTimeMs - elapsed);
    if (room.blackTimeMs <= 0) {
      finishGame(room, 'w', 'timeout', now);
    }
  }
}

function finishGame(
  room: InternalRoom,
  winner: 'w' | 'b' | 'draw',
  reason: GameOverInfo['reason'],
  now = Date.now()
): void {
  if (room.status === 'finished') return;
  room.status = 'finished';
  room.lastClockUpdateAt = null;
  room.drawOfferFrom = null;
  room.gameOver = {
    winner,
    reason,
    endedAt: now,
  };
}

function checkChessEndgame(room: InternalRoom, now = Date.now()): void {
  if (!room.chess.isGameOver()) return;

  if (room.chess.isCheckmate()) {
    const loser = room.chess.turn();
    const winner = loser === 'w' ? 'b' : 'w';
    finishGame(room, winner, 'checkmate', now);
  } else if (room.chess.isStalemate()) {
    finishGame(room, 'draw', 'stalemate', now);
  } else if (room.chess.isInsufficientMaterial()) {
    finishGame(room, 'draw', 'insufficient_material', now);
  } else if (room.chess.isThreefoldRepetition()) {
    finishGame(room, 'draw', 'threefold_repetition', now);
  } else if (room.chess.isDraw()) {
    finishGame(room, 'draw', 'fifty_move_rule', now);
  }
}

function serializeRoom(room: InternalRoom): RoomPublicState {
  const now = Date.now();
  syncClocks(room, now);
  return {
    roomCode: room.roomCode,
    status: room.status,
    timeControl: room.timeControl,
    initialTimeMs: room.initialTimeMs,
    whiteTimeMs: room.whiteTimeMs,
    blackTimeMs: room.blackTimeMs,
    turn: room.chess.turn(),
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    moves: room.moves,
    lastMove: room.lastMove,
    inCheck: room.chess.inCheck(),
    players: {
      w: room.players.w
        ? { name: room.players.w.name, connected: room.players.w.connected }
        : null,
      b: room.players.b
        ? { name: room.players.b.name, connected: room.players.b.connected }
        : null,
    },
    drawOfferFrom: room.drawOfferFrom,
    rematchVotes: Array.from(room.rematchVotes),
    gameOver: room.gameOver,
    startedAt: room.startedAt,
    serverNow: now,
    chat: room.chat.slice(-40),
  };
}

function pushSystemMessage(room: InternalRoom, content: string): void {
  room.chat.push({
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderName: 'System',
    senderColor: 'system',
    content,
    timestamp: Date.now(),
  });
}

function getPlayerColorByToken(room: InternalRoom, token: string): 'w' | 'b' | null {
  if (room.players.w?.token === token) return 'w';
  if (room.players.b?.token === token) return 'b';
  return null;
}

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    activeRooms: rooms.size,
    timestamp: Date.now(),
  });
});

app.get('/api/rooms/:code', (req, res) => {
  const code = normalizeRoomCode(req.params.code);
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json({
    roomCode: room.roomCode,
    status: room.status,
    timeControl: room.timeControl,
    hasOpenSeat: !room.players.w || !room.players.b,
  });
});

// Serve built React client (for single-service production deploy like Render/Railway)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDistPath)) {
  app.use(
    express.static(clientDistPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      },
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 8000,
});

function broadcastRoom(room: InternalRoom): void {
  io.to(room.roomCode).emit('room:state', serializeRoom(room));
}

io.on('connection', (socket: Socket) => {
  socket.on(
    'room:create',
    (
      payload: {
        playerName?: string;
        playerToken: string;
        side?: SidePreference;
        timeControl?: TimeControlKey;
      },
      ack?: (res: { ok: boolean; roomCode?: string; assignedColor?: 'w' | 'b'; state?: RoomPublicState; error?: string }) => void
    ) => {
      try {
        const roomCode = generateRoomCode();
        const timeControl: TimeControlKey = payload.timeControl || 'blitz_5';
        const initialTimeMs = TIME_CONTROL_MS[timeControl];
        const sidePref: SidePreference = payload.side || 'random';
        const hostColor: 'w' | 'b' =
          sidePref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sidePref;

        const playerName = (payload.playerName || 'Grandmaster').trim().slice(0, 24) || 'Player 1';

        const hostSlot: PlayerSlot = {
          token: payload.playerToken,
          socketId: socket.id,
          name: playerName,
          color: hostColor,
          connected: true,
          disconnectedAt: null,
        };

        const room: InternalRoom = {
          roomCode,
          chess: new Chess(),
          status: 'waiting',
          timeControl,
          hostSidePref: sidePref,
          initialTimeMs,
          whiteTimeMs: initialTimeMs,
          blackTimeMs: initialTimeMs,
          lastClockUpdateAt: null,
          players: {
            w: hostColor === 'w' ? hostSlot : null,
            b: hostColor === 'b' ? hostSlot : null,
          },
          moves: [],
          lastMove: null,
          drawOfferFrom: null,
          rematchVotes: new Set(),
          gameOver: null,
          startedAt: null,
          createdAt: Date.now(),
          chat: [],
        };

        pushSystemMessage(room, `${playerName} created room ${roomCode}. Waiting for opponent...`);
        rooms.set(roomCode, room);
        socketToRoom.set(socket.id, { roomCode, token: payload.playerToken });
        socket.join(roomCode);

        const state = serializeRoom(room);
        ack?.({ ok: true, roomCode, assignedColor: hostColor, state });
      } catch (err) {
        ack?.({ ok: false, error: 'Failed to create room' });
      }
    }
  );

  socket.on(
    'room:join',
    (
      payload: {
        roomCode: string;
        playerName?: string;
        playerToken: string;
      },
      ack?: (res: { ok: boolean; roomCode?: string; assignedColor?: 'w' | 'b'; state?: RoomPublicState; error?: string }) => void
    ) => {
      const code = normalizeRoomCode(payload.roomCode || '');
      const room = rooms.get(code);

      if (!room) {
        ack?.({ ok: false, error: `Room "${code || payload.roomCode}" was not found.` });
        return;
      }

      // Check if reconnecting existing player
      const existingColor = getPlayerColorByToken(room, payload.playerToken);
      if (existingColor) {
        const slot = room.players[existingColor]!;
        slot.socketId = socket.id;
        slot.connected = true;
        slot.disconnectedAt = null;
        socketToRoom.set(socket.id, { roomCode: room.roomCode, token: payload.playerToken });
        socket.join(room.roomCode);

        pushSystemMessage(room, `${slot.name} reconnected.`);
        const state = serializeRoom(room);
        ack?.({ ok: true, roomCode: room.roomCode, assignedColor: existingColor, state });
        broadcastRoom(room);
        return;
      }

      // Assign open seat if available
      const openColor: 'w' | 'b' | null = !room.players.w ? 'w' : !room.players.b ? 'b' : null;
      if (!openColor) {
        ack?.({ ok: false, error: 'This room is already full (2/2 players).' });
        return;
      }

      const guestName = (payload.playerName || 'Challenger').trim().slice(0, 24) || 'Player 2';
      room.players[openColor] = {
        token: payload.playerToken,
        socketId: socket.id,
        name: guestName,
        color: openColor,
        connected: true,
        disconnectedAt: null,
      };

      socketToRoom.set(socket.id, { roomCode: room.roomCode, token: payload.playerToken });
      socket.join(room.roomCode);

      if (room.players.w && room.players.b && room.status === 'waiting') {
        const now = Date.now();
        room.status = 'playing';
        room.startedAt = now;
        room.lastClockUpdateAt = room.initialTimeMs !== null ? now : null;
        pushSystemMessage(room, `${guestName} joined! Match started — White to move.`);
      }

      const state = serializeRoom(room);
      ack?.({ ok: true, roomCode: room.roomCode, assignedColor: openColor, state });
      broadcastRoom(room);
    }
  );

  socket.on(
    'game:move',
    (
      payload: {
        roomCode: string;
        playerToken: string;
        from: string;
        to: string;
        promotion?: string;
      },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const code = normalizeRoomCode(payload.roomCode);
      const room = rooms.get(code);
      if (!room || room.status !== 'playing') {
        ack?.({ ok: false, error: 'Game is not active.' });
        return;
      }

      const playerColor = getPlayerColorByToken(room, payload.playerToken);
      if (!playerColor) {
        ack?.({ ok: false, error: 'Unauthorized player.' });
        return;
      }

      const now = Date.now();
      syncClocks(room, now);
      if (room.status !== 'playing') {
        broadcastRoom(room);
        ack?.({ ok: false, error: 'Time expired.' });
        return;
      }

      if (room.chess.turn() !== playerColor) {
        ack?.({ ok: false, error: 'Not your turn.' });
        return;
      }

      try {
        const moveResult = room.chess.move({
          from: payload.from,
          to: payload.to,
          promotion: payload.promotion || 'q',
        });

        if (!moveResult) {
          ack?.({ ok: false, error: 'Illegal move.' });
          return;
        }

        room.lastClockUpdateAt = room.initialTimeMs !== null ? now : null;
        room.lastMove = { from: moveResult.from, to: moveResult.to };
        room.drawOfferFrom = null;

        room.moves.push({
          san: moveResult.san,
          from: moveResult.from,
          to: moveResult.to,
          piece: moveResult.piece,
          color: moveResult.color,
          captured: moveResult.captured,
          promotion: moveResult.promotion,
          fen: room.chess.fen(),
          timestamp: now,
        });

        checkChessEndgame(room, now);
        ack?.({ ok: true });
        broadcastRoom(room);
      } catch {
        ack?.({ ok: false, error: 'Illegal chess move.' });
      }
    }
  );

  socket.on('game:offer_draw', (payload: { roomCode: string; playerToken: string }) => {
    const room = rooms.get(normalizeRoomCode(payload.roomCode));
    if (!room || room.status !== 'playing') return;
    const color = getPlayerColorByToken(room, payload.playerToken);
    if (!color) return;

    if (room.drawOfferFrom && room.drawOfferFrom !== color) {
      // Mutual draw!
      syncClocks(room);
      finishGame(room, 'draw', 'draw_agreement');
      pushSystemMessage(room, 'Draw agreed by both players.');
    } else {
      room.drawOfferFrom = color;
    }
    broadcastRoom(room);
  });

  socket.on(
    'game:respond_draw',
    (payload: { roomCode: string; playerToken: string; accept: boolean }) => {
      const room = rooms.get(normalizeRoomCode(payload.roomCode));
      if (!room || room.status !== 'playing') return;
      const color = getPlayerColorByToken(room, payload.playerToken);
      if (!color || !room.drawOfferFrom || room.drawOfferFrom === color) return;

      if (payload.accept) {
        syncClocks(room);
        finishGame(room, 'draw', 'draw_agreement');
        pushSystemMessage(room, 'Draw offer accepted.');
      } else {
        room.drawOfferFrom = null;
        pushSystemMessage(room, 'Draw offer declined.');
      }
      broadcastRoom(room);
    }
  );

  socket.on('game:resign', (payload: { roomCode: string; playerToken: string }) => {
    const room = rooms.get(normalizeRoomCode(payload.roomCode));
    if (!room || room.status !== 'playing') return;
    const color = getPlayerColorByToken(room, payload.playerToken);
    if (!color) return;

    syncClocks(room);
    const winner = color === 'w' ? 'b' : 'w';
    finishGame(room, winner, 'resignation');
    const playerName = room.players[color]?.name || (color === 'w' ? 'White' : 'Black');
    pushSystemMessage(room, `${playerName} resigned.`);
    broadcastRoom(room);
  });

  socket.on('game:rematch', (payload: { roomCode: string; playerToken: string }) => {
    const room = rooms.get(normalizeRoomCode(payload.roomCode));
    if (!room || room.status !== 'finished') return;
    const color = getPlayerColorByToken(room, payload.playerToken);
    if (!color) return;

    room.rematchVotes.add(color);
    const playerName = room.players[color]?.name || (color === 'w' ? 'White' : 'Black');
    pushSystemMessage(room, `${playerName} requested a rematch.`);

    if (room.rematchVotes.has('w') && room.rematchVotes.has('b') && room.players.w && room.players.b) {
      // Swap sides for fairness
      const prevWhite = room.players.w;
      const prevBlack = room.players.b;
      prevWhite.color = 'b';
      prevBlack.color = 'w';
      room.players.w = prevBlack;
      room.players.b = prevWhite;

      const now = Date.now();
      room.chess = new Chess();
      room.status = 'playing';
      room.whiteTimeMs = room.initialTimeMs;
      room.blackTimeMs = room.initialTimeMs;
      room.lastClockUpdateAt = room.initialTimeMs !== null ? now : null;
      room.moves = [];
      room.lastMove = null;
      room.drawOfferFrom = null;
      room.rematchVotes.clear();
      room.gameOver = null;
      room.startedAt = now;

      pushSystemMessage(room, 'Rematch started! Sides swapped.');
      io.to(room.roomCode).emit('room:rematch_started', {
        whiteToken: room.players.w.token,
        blackToken: room.players.b.token,
      });
    }

    broadcastRoom(room);
  });

  socket.on(
    'chat:send',
    (payload: { roomCode: string; playerToken: string; content: string; isEmote?: boolean }) => {
      const room = rooms.get(normalizeRoomCode(payload.roomCode));
      if (!room) return;
      const color = getPlayerColorByToken(room, payload.playerToken);
      if (!color) return;
      const trimmed = (payload.content || '').trim().slice(0, 140);
      if (!trimmed) return;

      const senderName = room.players[color]?.name || (color === 'w' ? 'White' : 'Black');
      room.chat.push({
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderName,
        senderColor: color,
        content: trimmed,
        isEmote: Boolean(payload.isEmote),
        timestamp: Date.now(),
      });

      broadcastRoom(room);
    }
  );

  socket.on('room:leave', (payload: { roomCode: string; playerToken: string }) => {
    const room = rooms.get(normalizeRoomCode(payload.roomCode));
    if (!room) return;
    socket.leave(room.roomCode);
    socketToRoom.delete(socket.id);
    const color = getPlayerColorByToken(room, payload.playerToken);
    if (color && room.players[color]) {
      if (room.status === 'playing') {
        syncClocks(room);
        finishGame(room, color === 'w' ? 'b' : 'w', 'abandonment');
        pushSystemMessage(room, `${room.players[color]!.name} left the match.`);
      } else if (room.status === 'waiting') {
        rooms.delete(room.roomCode);
        return;
      }
      room.players[color]!.connected = false;
      broadcastRoom(room);
    }
  });

  socket.on('disconnect', () => {
    const mapping = socketToRoom.get(socket.id);
    if (!mapping) return;
    socketToRoom.delete(socket.id);

    const room = rooms.get(mapping.roomCode);
    if (!room) return;

    const color = getPlayerColorByToken(room, mapping.token);
    if (!color || !room.players[color]) return;

    // Only mark disconnected if socketId still matches (wasn't replaced by newer tab)
    if (room.players[color]!.socketId === socket.id) {
      room.players[color]!.connected = false;
      room.players[color]!.disconnectedAt = Date.now();
      broadcastRoom(room);
    }
  });
});

// Authoritative server clock & disconnect monitor (100ms precision)
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.status === 'playing') {
      const prevStatus = room.status;
      syncClocks(room, now);

      // Check 90s abandonment timeout if a player disconnected
      for (const side of ['w', 'b'] as const) {
        const slot = room.players[side];
        if (slot && !slot.connected && slot.disconnectedAt && now - slot.disconnectedAt > 90_000) {
          finishGame(room, side === 'w' ? 'b' : 'w', 'abandonment', now);
          pushSystemMessage(room, `${slot.name} forfeited due to disconnection.`);
        }
      }

      if (prevStatus !== room.status) {
        broadcastRoom(room);
      }
    }

    // Garbage-collect stale inactive rooms older than 2 hours
    const bothDisconnected =
      (!room.players.w || !room.players.w.connected) &&
      (!room.players.b || !room.players.b.connected);
    if (bothDisconnected && now - room.createdAt > 2 * 60 * 60 * 1000) {
      rooms.delete(code);
    }
  }
}, 100);

// Periodic authoritative clock sync broadcast every 1s for active timed games
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.status === 'playing' && room.initialTimeMs !== null) {
      syncClocks(room, now);
      io.to(room.roomCode).emit('clock:sync', {
        whiteTimeMs: room.whiteTimeMs,
        blackTimeMs: room.blackTimeMs,
        turn: room.chess.turn(),
        serverNow: now,
      });
    }
  }
}, 1000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[AURELIA CHESS SERVER] Listening on http://0.0.0.0:${PORT}`);
});

