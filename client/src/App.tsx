import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { io, Socket } from 'socket.io-client';
import {
  Check,
  Flag,
  Handshake,
  Home,
  Link2,
  ListOrdered,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AI_PRESETS, BOARD_THEMES, TIME_CONTROLS } from './constants/themes';
import {
  BoardThemeId,
  GameMode,
  GameOverInfo,
  MoveRecord,
  OracleAnalysisResult,
  PieceColor,
  PieceSymbol,
  RoomPublicState,
  SidePreference,
  TimeControlKey,
} from './types/chess';
import { computeMaterialAndCaptured, evaluatePositionWhiteCp } from './utils/evalEngine';
import { StockfishOracleEngine } from './utils/oracleEngine';
import { soundEngine } from './utils/soundEngine';
import { AdminOracleHUD } from './components/AdminOracleHUD';
import { ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { GameOverModal } from './components/GameOverModal';
import { Lobby } from './components/Lobby';
import { PlayerCard } from './components/PlayerCard';
import { SidebarPanel } from './components/SidebarPanel';
import { ChessPieceSvg } from './components/ChessPieces';

function getOrCreateSessionToken(): string {
  const key = 'aurelia_chess_player_token';
  let token = sessionStorage.getItem(key);
  if (!token) {
    token = `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(key, token);
  }
  return token;
}

function playSoundForChessState(
  chess: Chess,
  lastSan?: string,
  wasCapture?: boolean
): void {
  if (chess.inCheck() && !chess.isCheckmate()) {
    soundEngine.playCheck();
  } else if (lastSan?.startsWith('O-O')) {
    soundEngine.playCastle();
  } else if (wasCapture) {
    soundEngine.playCapture();
  } else {
    soundEngine.playMove();
  }
}

export const App: React.FC = () => {
  // Persistent user preferences
  const [playerName, setPlayerName] = useState<string>(
    () => localStorage.getItem('aurelia_player_name') || 'Grandmaster'
  );
  const [themeId, setThemeId] = useState<BoardThemeId>(
    () => (localStorage.getItem('aurelia_board_theme') as BoardThemeId) || 'obsidian'
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showEvalBar, setShowEvalBar] = useState<boolean>(true);

  useEffect(() => {
    localStorage.setItem('aurelia_player_name', playerName);
  }, [playerName]);

  useEffect(() => {
    localStorage.setItem('aurelia_board_theme', themeId);
  }, [themeId]);

  // Core navigation & board orientation
  const [mode, setMode] = useState<GameMode>('lobby');
  const [flipped, setFlipped] = useState<boolean>(false);
  const [autoFlipLocal, setAutoFlipLocal] = useState<boolean>(false);
  const [gameOverModalOpen, setGameOverModalOpen] = useState<boolean>(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [isSubmittingLobby, setIsSubmittingLobby] = useState<boolean>(false);

  // Local / AI game state
  const localChessRef = useRef<Chess>(new Chess());
  const [localFen, setLocalFen] = useState<string>(() => localChessRef.current.fen());
  const [localMoves, setLocalMoves] = useState<MoveRecord[]>([]);
  const [localLastMove, setLocalLastMove] = useState<{ from: string; to: string } | null>(null);
  const [localStatus, setLocalStatus] = useState<'waiting' | 'playing' | 'finished'>('playing');
  const [localGameOver, setLocalGameOver] = useState<GameOverInfo | null>(null);
  const [localStartedAt, setLocalStartedAt] = useState<number>(Date.now());
  const [localTimeControl, setLocalTimeControl] = useState<TimeControlKey>('rapid_10');
  const [localWhiteTimeMs, setLocalWhiteTimeMs] = useState<number | null>(600_000);
  const [localBlackTimeMs, setLocalBlackTimeMs] = useState<number | null>(600_000);
  const [localWhiteName, setLocalWhiteName] = useState<string>('White');
  const [localBlackName, setLocalBlackName] = useState<string>('Black');

  // AI specific config & worker
  const [aiLevel, setAiLevel] = useState<number>(5);
  const [aiElo, setAiElo] = useState<number>(1200);
  const [humanSideInAI, setHumanSideInAI] = useState<PieceColor>('w');
  const [isAIThinking, setIsAIThinking] = useState<boolean>(false);
  const [openingName, setOpeningName] = useState<string | null>(null);
  const [evalCp, setEvalCp] = useState<number>(0);

  const aiWorkerRef = useRef<Worker | null>(null);
  const aiReqIdRef = useRef<number>(0);

  // Stealth Admin Oracle State & Dedicated Background Worker
  const [oracleActive, setOracleActive] = useState<boolean>(false);
  const [oracleVisualStyle, setOracleVisualStyle] = useState<'arrows' | 'stealth'>('arrows');
  const [oracleFocusedRank, setOracleFocusedRank] = useState<number>(1);
  const [oracleAnalysis, setOracleAnalysis] = useState<OracleAnalysisResult | null>(null);
  const [oracleCalculating, setOracleCalculating] = useState<boolean>(false);
  const [oracleToast, setOracleToast] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);
  const [mobileLinkCopied, setMobileLinkCopied] = useState<boolean>(false);
  const oracleEngineRef = useRef<StockfishOracleEngine | null>(null);
  const oracleReqIdRef = useRef<number>(0);
  const keystrokeBufferRef = useRef<{ text: string; lastKeyAt: number }>({
    text: '',
    lastKeyAt: 0,
  });
  const headerTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });
  const headerHoldTimerRef = useRef<number | null>(null);
  const headerHoldTriggeredRef = useRef<boolean>(false);

  // Online Multiplayer Socket & Room State
  const playerTokenRef = useRef<string>(getOrCreateSessionToken());
  const socketRef = useRef<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);
  const [onlineRoom, setOnlineRoom] = useState<RoomPublicState | null>(null);
  const [onlineMyColor, setOnlineMyColor] = useState<PieceColor>('w');
  const onlineClockBaseRef = useRef<{
    whiteMs: number | null;
    blackMs: number | null;
    turn: PieceColor;
    syncedPerf: number;
    status: 'waiting' | 'playing' | 'finished';
  }>({
    whiteMs: null,
    blackMs: null,
    turn: 'w',
    syncedPerf: performance.now(),
    status: 'waiting',
  });
  const [onlineDisplayClock, setOnlineDisplayClock] = useState<{
    whiteMs: number | null;
    blackMs: number | null;
  }>({ whiteMs: null, blackMs: null });
  const prevOnlineMovesLenRef = useRef<number>(0);
  const prevOnlineStatusRef = useRef<string>('waiting');
  const autoJoinedUrlRef = useRef<boolean>(false);
  const lastTickSecondRef = useRef<number | null>(null);

  // Spawn / reset AI Web Worker helper
  const initAIWorker = useCallback(() => {
    if (aiWorkerRef.current) {
      aiWorkerRef.current.terminate();
    }
    const worker = new Worker(new URL('./workers/ai.worker.ts', import.meta.url), {
      type: 'module',
    });
    aiWorkerRef.current = worker;
    return worker;
  }, []);

  useEffect(() => {
    initAIWorker();
    return () => {
      aiWorkerRef.current?.terminate();
    };
  }, [initAIWorker]);

  // Dedicated Stockfish 19 Oracle Engine + Secret Blind Keystroke Listener ("admin" / "oracle" / "cheat")
  const getOracleEngine = useCallback(() => {
    if (!oracleEngineRef.current) {
      oracleEngineRef.current = new StockfishOracleEngine();
    }
    return oracleEngineRef.current;
  }, []);

  useEffect(() => {
    return () => {
      oracleEngineRef.current?.destroy();
      oracleEngineRef.current = null;
    };
  }, []);

  const toggleAdminOracle = useCallback((forceState?: boolean) => {
    setOracleActive((prev) => {
      const next = forceState !== undefined ? forceState : !prev;
      if (next) {
        setOracleVisualStyle('arrows');
        setOracleToast('Admin Oracle Active (Hold Logo / ` for Stealth)');
      } else {
        setOracleToast('Admin Oracle Locked');
      }
      setTimeout(() => setOracleToast(null), 2000);
      return next;
    });
  }, []);

  // Touch-friendly Match Header Knight Emblem Sensor:
  // - 5 rapid taps -> Toggle Admin Oracle ON/OFF
  // - 520ms Long-Press (Hold) -> Unlock Oracle (if off) OR toggle Ghost Stealth Mode (if on)
  const handleMatchLogoPointerDown = useCallback(() => {
    headerHoldTriggeredRef.current = false;
    if (headerHoldTimerRef.current) window.clearTimeout(headerHoldTimerRef.current);
    headerHoldTimerRef.current = window.setTimeout(() => {
      headerHoldTriggeredRef.current = true;
      setOracleActive((currentlyActive) => {
        if (!currentlyActive) {
          setOracleVisualStyle('arrows');
          setOracleToast('Admin Oracle Active');
          setTimeout(() => setOracleToast(null), 1800);
          return true;
        }
        setOracleVisualStyle((prevStyle) => {
          const nextStyle = prevStyle === 'arrows' ? 'stealth' : 'arrows';
          setOracleToast(nextStyle === 'stealth' ? 'Ghost Stealth ON' : 'Full Tactical Arrows');
          setTimeout(() => setOracleToast(null), 1600);
          return nextStyle;
        });
        return true;
      });
    }, 520);
  }, []);

  const handleMatchLogoPointerUp = useCallback(() => {
    if (headerHoldTimerRef.current) {
      window.clearTimeout(headerHoldTimerRef.current);
      headerHoldTimerRef.current = null;
    }
    if (headerHoldTriggeredRef.current) return;

    const now = Date.now();
    const within = now - headerTapRef.current.lastTap < 2200;
    const nextCount = within ? headerTapRef.current.count + 1 : 1;
    headerTapRef.current = { count: nextCount, lastTap: now };

    if (nextCount >= 5) {
      headerTapRef.current = { count: 0, lastTap: 0 };
      toggleAdminOracle();
    }
  }, [toggleAdminOracle]);

  useEffect(() => {
    const SECRET_CODES = ['admin', 'oracle', 'cheat'];

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Instant Stealth Toggle with Backtick (`) when Oracle is unlocked
      if (e.key === '`') {
        setOracleActive((currentlyActive) => {
          if (currentlyActive) {
            setOracleVisualStyle((s) => (s === 'arrows' ? 'stealth' : 'arrows'));
          }
          return currentlyActive;
        });
        return;
      }

      if (e.key.length !== 1) return;

      const now = Date.now();
      const elapsed = now - keystrokeBufferRef.current.lastKeyAt;
      const base = elapsed > 3000 ? '' : keystrokeBufferRef.current.text;
      const updated = (base + e.key.toLowerCase()).slice(-12);

      keystrokeBufferRef.current = { text: updated, lastKeyAt: now };

      if (SECRET_CODES.some((code) => updated.endsWith(code))) {
        keystrokeBufferRef.current = { text: '', lastKeyAt: 0 };
        toggleAdminOracle();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleAdminOracle]);

  // Toggle sound engine
  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      if (next) soundEngine.playMove();
      return next;
    });
  }, []);

  // Initialize Socket.io connection
  useEffect(() => {
    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('room:state', (state: RoomPublicState) => {
      onlineClockBaseRef.current = {
        whiteMs: state.whiteTimeMs,
        blackMs: state.blackTimeMs,
        turn: state.turn,
        syncedPerf: performance.now(),
        status: state.status,
      };
      setOnlineDisplayClock({
        whiteMs: state.whiteTimeMs,
        blackMs: state.blackTimeMs,
      });

      // Audio cues on new move or game finish
      if (state.moves.length > prevOnlineMovesLenRef.current && state.moves.length > 0) {
        const latestMove = state.moves[state.moves.length - 1];
        try {
          const tempChess = new Chess(state.fen);
          playSoundForChessState(tempChess, latestMove.san, Boolean(latestMove.captured));
          setEvalCp(evaluatePositionWhiteCp(tempChess));
        } catch {
          soundEngine.playMove();
        }
      } else if (state.moves.length === 0) {
        setEvalCp(0);
      }
      prevOnlineMovesLenRef.current = state.moves.length;

      if (prevOnlineStatusRef.current !== 'finished' && state.status === 'finished' && state.gameOver) {
        setGameOverModalOpen(true);
      }
      if (prevOnlineStatusRef.current === 'finished' && state.status === 'playing') {
        setGameOverModalOpen(false);
      }
      prevOnlineStatusRef.current = state.status;

      setOnlineRoom(state);
    });

    socket.on(
      'clock:sync',
      (sync: {
        whiteTimeMs: number | null;
        blackTimeMs: number | null;
        turn: PieceColor;
      }) => {
        onlineClockBaseRef.current = {
          ...onlineClockBaseRef.current,
          whiteMs: sync.whiteTimeMs,
          blackMs: sync.blackTimeMs,
          turn: sync.turn,
          syncedPerf: performance.now(),
        };
      }
    );

    socket.on(
      'room:rematch_started',
      (info: { whiteToken: string; blackToken: string }) => {
        const myTok = playerTokenRef.current;
        if (info.whiteToken === myTok) {
          setOnlineMyColor('w');
          setFlipped(false);
        } else if (info.blackToken === myTok) {
          setOnlineMyColor('b');
          setFlipped(true);
        }
        prevOnlineMovesLenRef.current = 0;
        setEvalCp(0);
        setGameOverModalOpen(false);
        soundEngine.playCastle();
      }
    );

    return () => {
      socket.disconnect();
    };
  }, []);

  // Play GameOver chord whenever GameOverModal opens
  useEffect(() => {
    if (!gameOverModalOpen) return;
    const activeOver = mode === 'online' ? onlineRoom?.gameOver : localGameOver;
    if (!activeOver) return;

    if (activeOver.winner === 'draw') {
      soundEngine.playGameOver('draw');
    } else if (mode === 'online') {
      soundEngine.playGameOver(activeOver.winner === onlineMyColor ? 'win' : 'loss');
    } else if (mode === 'ai') {
      soundEngine.playGameOver(activeOver.winner === humanSideInAI ? 'win' : 'loss');
    } else {
      soundEngine.playGameOver('win');
    }
  }, [gameOverModalOpen, humanSideInAI, localGameOver, mode, onlineMyColor, onlineRoom?.gameOver]);

  // Join Online Room Handler (also used for ?room=CH-XXXX auto-join & socket reconnect)
  const handleJoinOnlineRoom = useCallback(
    (roomCodeInput: string) => {
      const socket = socketRef.current;
      if (!socket) return;
      setLobbyError(null);
      setIsSubmittingLobby(true);

      socket.emit(
        'room:join',
        {
          roomCode: roomCodeInput,
          playerName,
          playerToken: playerTokenRef.current,
        },
        (res: {
          ok: boolean;
          roomCode?: string;
          assignedColor?: PieceColor;
          state?: RoomPublicState;
          error?: string;
        }) => {
          setIsSubmittingLobby(false);
          if (!res.ok || !res.state || !res.assignedColor || !res.roomCode) {
            setLobbyError(res.error || 'Could not join room.');
            return;
          }

          prevOnlineMovesLenRef.current = res.state.moves.length;
          prevOnlineStatusRef.current = res.state.status;
          onlineClockBaseRef.current = {
            whiteMs: res.state.whiteTimeMs,
            blackMs: res.state.blackTimeMs,
            turn: res.state.turn,
            syncedPerf: performance.now(),
            status: res.state.status,
          };
          setOnlineDisplayClock({
            whiteMs: res.state.whiteTimeMs,
            blackMs: res.state.blackTimeMs,
          });
          setOnlineMyColor(res.assignedColor);
          setFlipped(res.assignedColor === 'b');
          setOnlineRoom(res.state);
          setMode('online');
          setOpeningName(null);

          try {
            const temp = new Chess(res.state.fen);
            setEvalCp(evaluatePositionWhiteCp(temp));
          } catch {
            setEvalCp(0);
          }

          const url = new URL(window.location.href);
          url.searchParams.set('room', res.roomCode);
          window.history.replaceState({}, '', url.toString());
        }
      );
    },
    [playerName]
  );

  // Auto-join from URL query ?room=CH-8492 or auto-rejoin on reconnect
  useEffect(() => {
    if (!socketConnected) return;

    if (mode === 'online' && onlineRoom?.roomCode) {
      handleJoinOnlineRoom(onlineRoom.roomCode);
      return;
    }

    if (!autoJoinedUrlRef.current) {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) {
        autoJoinedUrlRef.current = true;
        handleJoinOnlineRoom(roomParam);
      }
    }
  }, [handleJoinOnlineRoom, mode, onlineRoom?.roomCode, socketConnected]);

  // Create Online Room Handler
  const handleCreateOnlineRoom = useCallback(
    (side: SidePreference, timeControl: TimeControlKey) => {
      const socket = socketRef.current;
      if (!socket) return;
      setLobbyError(null);
      setIsSubmittingLobby(true);

      socket.emit(
        'room:create',
        {
          playerName,
          playerToken: playerTokenRef.current,
          side,
          timeControl,
        },
        (res: {
          ok: boolean;
          roomCode?: string;
          assignedColor?: PieceColor;
          state?: RoomPublicState;
          error?: string;
        }) => {
          setIsSubmittingLobby(false);
          if (!res.ok || !res.state || !res.assignedColor || !res.roomCode) {
            setLobbyError(res.error || 'Failed to create room.');
            return;
          }

          prevOnlineMovesLenRef.current = 0;
          prevOnlineStatusRef.current = res.state.status;
          onlineClockBaseRef.current = {
            whiteMs: res.state.whiteTimeMs,
            blackMs: res.state.blackTimeMs,
            turn: res.state.turn,
            syncedPerf: performance.now(),
            status: res.state.status,
          };
          setOnlineDisplayClock({
            whiteMs: res.state.whiteTimeMs,
            blackMs: res.state.blackTimeMs,
          });
          setOnlineMyColor(res.assignedColor);
          setFlipped(res.assignedColor === 'b');
          setOnlineRoom(res.state);
          setEvalCp(0);
          setOpeningName(null);
          setGameOverModalOpen(false);
          setMode('online');

          const url = new URL(window.location.href);
          url.searchParams.set('room', res.roomCode);
          window.history.replaceState({}, '', url.toString());
        }
      );
    },
    [playerName]
  );

  // Online millisecond smooth clock interpolation + <10s warning tick
  useEffect(() => {
    if (mode !== 'online') return;
    const interval = setInterval(() => {
      const base = onlineClockBaseRef.current;
      if (base.status !== 'playing' || (base.whiteMs === null && base.blackMs === null)) {
        return;
      }
      const elapsed = Math.max(0, performance.now() - base.syncedPerf);
      const nextWhite =
        base.whiteMs !== null
          ? base.turn === 'w'
            ? Math.max(0, base.whiteMs - elapsed)
            : base.whiteMs
          : null;
      const nextBlack =
        base.blackMs !== null
          ? base.turn === 'b'
            ? Math.max(0, base.blackMs - elapsed)
            : base.blackMs
          : null;

      setOnlineDisplayClock({ whiteMs: nextWhite, blackMs: nextBlack });

      const activeMs = base.turn === 'w' ? nextWhite : nextBlack;
      if (activeMs !== null && activeMs > 0 && activeMs < 10_000) {
        const sec = Math.ceil(activeMs / 1000);
        if (lastTickSecondRef.current !== sec) {
          lastTickSecondRef.current = sec;
          soundEngine.playLowTimeTick();
        }
      } else {
        lastTickSecondRef.current = null;
      }
    }, 50);

    return () => clearInterval(interval);
  }, [mode]);

  // Helper to check endgame in Local / AI modes
  const checkAndFinalizeLocalEndgame = useCallback((chess: Chess): boolean => {
    if (!chess.isGameOver()) return false;

    let winner: 'w' | 'b' | 'draw' = 'draw';
    let reason: GameOverInfo['reason'] = 'stalemate';

    if (chess.isCheckmate()) {
      winner = chess.turn() === 'w' ? 'b' : 'w';
      reason = 'checkmate';
    } else if (chess.isStalemate()) {
      reason = 'stalemate';
    } else if (chess.isInsufficientMaterial()) {
      reason = 'insufficient_material';
    } else if (chess.isThreefoldRepetition()) {
      reason = 'threefold_repetition';
    } else {
      reason = 'fifty_move_rule';
    }

    setLocalStatus('finished');
    setLocalGameOver({ winner, reason, endedAt: Date.now() });
    setGameOverModalOpen(true);
    return true;
  }, []);

  // Trigger AI Worker search when it's AI's turn in 'ai' mode
  const triggerAIMove = useCallback(
    (currentFen: string, level: number, elo: number) => {
      const worker = aiWorkerRef.current;
      if (!worker) return;

      const reqId = ++aiReqIdRef.current;
      const requestedAt = performance.now();
      setIsAIThinking(true);

      worker.onmessage = (e) => {
        const data = e.data as {
          id: number;
          bestMove: { from: string; to: string; promotion?: string } | null;
          evalCp: number;
          openingName?: string;
        };
        if (data.id !== aiReqIdRef.current) return;

        const minDelay = Math.max(0, 260 - (performance.now() - requestedAt));
        setTimeout(() => {
          if (reqId !== aiReqIdRef.current) return;
          setIsAIThinking(false);

          if (!data.bestMove) return;

          const chess = localChessRef.current;
          try {
            const moveRes = chess.move({
              from: data.bestMove.from,
              to: data.bestMove.to,
              promotion: data.bestMove.promotion || 'q',
            });
            if (!moveRes) return;

            const now = Date.now();
            setLocalFen(chess.fen());
            setLocalLastMove({ from: moveRes.from, to: moveRes.to });
            setLocalMoves((prev) => [
              ...prev,
              {
                san: moveRes.san,
                from: moveRes.from,
                to: moveRes.to,
                piece: moveRes.piece,
                color: moveRes.color,
                captured: moveRes.captured,
                promotion: moveRes.promotion,
                fen: chess.fen(),
                timestamp: now,
              },
            ]);

            if (data.openingName) {
              setOpeningName(data.openingName);
            }
            setEvalCp(data.evalCp);

            playSoundForChessState(chess, moveRes.san, Boolean(moveRes.captured));
            checkAndFinalizeLocalEndgame(chess);
          } catch {
            // Ignore stale move
          }
        }, minDelay);
      };

      worker.postMessage({
        id: reqId,
        fen: currentFen,
        elo,
        level,
      });
    },
    [checkAndFinalizeLocalEndgame]
  );

  // Start AI Match
  const handleStartAIMatch = useCallback(
    (level: number, elo: number, sidePref: SidePreference, tc: TimeControlKey) => {
      const chosenSide: PieceColor =
        sidePref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sidePref;

      const tcObj = TIME_CONTROLS.find((t) => t.key === tc);
      const initialMs = tcObj?.initialMs ?? null;
      const presetLabel =
        AI_PRESETS.reduce((prev, curr) =>
          Math.abs(curr.elo - elo) < Math.abs(prev.elo - elo) ? curr : prev
        )?.label || 'Engine';

      initAIWorker();
      aiReqIdRef.current++;

      const freshChess = new Chess();
      localChessRef.current = freshChess;
      setLocalFen(freshChess.fen());
      setLocalMoves([]);
      setLocalLastMove(null);
      setLocalStatus('playing');
      setLocalGameOver(null);
      setGameOverModalOpen(false);
      setLocalStartedAt(Date.now());
      setLocalTimeControl(tc);
      setLocalWhiteTimeMs(initialMs);
      setLocalBlackTimeMs(initialMs);
      setAiLevel(level);
      setAiElo(elo);
      setHumanSideInAI(chosenSide);
      setFlipped(chosenSide === 'b');
      setOpeningName(null);
      setEvalCp(0);
      setIsAIThinking(false);

      const aiLabel = `Aurelia AI (${presetLabel})`;
      setLocalWhiteName(chosenSide === 'w' ? playerName || 'You' : aiLabel);
      setLocalBlackName(chosenSide === 'b' ? playerName || 'You' : aiLabel);
      setMode('ai');

      soundEngine.playCastle();

      if (chosenSide === 'b') {
        triggerAIMove(freshChess.fen(), level, elo);
      }
    },
    [initAIWorker, playerName, triggerAIMove]
  );

  // Start Local 2-Player Match
  const handleStartLocalMatch = useCallback(
    (whiteName: string, blackName: string, tc: TimeControlKey, autoFlip: boolean) => {
      const tcObj = TIME_CONTROLS.find((t) => t.key === tc);
      const initialMs = tcObj?.initialMs ?? null;

      aiReqIdRef.current++;
      setIsAIThinking(false);

      const freshChess = new Chess();
      localChessRef.current = freshChess;
      setLocalFen(freshChess.fen());
      setLocalMoves([]);
      setLocalLastMove(null);
      setLocalStatus('playing');
      setLocalGameOver(null);
      setGameOverModalOpen(false);
      setLocalStartedAt(Date.now());
      setLocalTimeControl(tc);
      setLocalWhiteTimeMs(initialMs);
      setLocalBlackTimeMs(initialMs);
      setLocalWhiteName(whiteName);
      setLocalBlackName(blackName);
      setAutoFlipLocal(autoFlip);
      setFlipped(false);
      setOpeningName(null);
      setEvalCp(0);
      setMode('local');

      soundEngine.playCastle();
    },
    []
  );

  // Local & AI Countdown Clock Ticker (50ms accuracy)
  useEffect(() => {
    if ((mode !== 'ai' && mode !== 'local') || localStatus !== 'playing') return;
    if (localWhiteTimeMs === null && localBlackTimeMs === null) return;

    let prevPerf = performance.now();
    const timer = setInterval(() => {
      const nowPerf = performance.now();
      const dt = Math.max(0, nowPerf - prevPerf);
      prevPerf = nowPerf;

      const activeTurn = localChessRef.current.turn();
      if (activeTurn === 'w') {
        setLocalWhiteTimeMs((prev) => {
          if (prev === null) return null;
          const next = Math.max(0, prev - dt);
          if (next > 0 && next < 10_000) {
            const sec = Math.ceil(next / 1000);
            if (lastTickSecondRef.current !== sec) {
              lastTickSecondRef.current = sec;
              soundEngine.playLowTimeTick();
            }
          }
          if (next <= 0) {
            aiReqIdRef.current++;
            setIsAIThinking(false);
            setLocalStatus('finished');
            setLocalGameOver({ winner: 'b', reason: 'timeout', endedAt: Date.now() });
            setGameOverModalOpen(true);
          }
          return next;
        });
      } else {
        setLocalBlackTimeMs((prev) => {
          if (prev === null) return null;
          const next = Math.max(0, prev - dt);
          if (next > 0 && next < 10_000) {
            const sec = Math.ceil(next / 1000);
            if (lastTickSecondRef.current !== sec) {
              lastTickSecondRef.current = sec;
              soundEngine.playLowTimeTick();
            }
          }
          if (next <= 0) {
            aiReqIdRef.current++;
            setIsAIThinking(false);
            setLocalStatus('finished');
            setLocalGameOver({ winner: 'w', reason: 'timeout', endedAt: Date.now() });
            setGameOverModalOpen(true);
          }
          return next;
        });
      }
    }, 50);

    return () => clearInterval(timer);
  }, [localBlackTimeMs === null, localStatus, localWhiteTimeMs === null, mode]);

  // Unified Board Move Handler
  const handleBoardMove = useCallback(
    (from: string, to: string, promotion?: PieceSymbol) => {
      if (mode === 'online') {
        if (!onlineRoom || onlineRoom.status !== 'playing' || !socketRef.current) return false;
        socketRef.current.emit('game:move', {
          roomCode: onlineRoom.roomCode,
          playerToken: playerTokenRef.current,
          from,
          to,
          promotion: promotion || 'q',
        });
        return true;
      }

      if (localStatus !== 'playing') return false;
      const chess = localChessRef.current;

      if (mode === 'ai' && chess.turn() !== humanSideInAI) {
        return false;
      }

      try {
        const moveRes = chess.move({
          from,
          to,
          promotion: promotion || 'q',
        });
        if (!moveRes) return false;

        const now = Date.now();
        const nextFen = chess.fen();
        setLocalFen(nextFen);
        setLocalLastMove({ from: moveRes.from, to: moveRes.to });
        setLocalMoves((prev) => [
          ...prev,
          {
            san: moveRes.san,
            from: moveRes.from,
            to: moveRes.to,
            piece: moveRes.piece,
            color: moveRes.color,
            captured: moveRes.captured,
            promotion: moveRes.promotion,
            fen: nextFen,
            timestamp: now,
          },
        ]);

        setEvalCp(evaluatePositionWhiteCp(chess));
        playSoundForChessState(chess, moveRes.san, Boolean(moveRes.captured));

        const ended = checkAndFinalizeLocalEndgame(chess);
        if (!ended) {
          if (mode === 'local' && autoFlipLocal) {
            setFlipped(chess.turn() === 'b');
          } else if (mode === 'ai') {
            triggerAIMove(nextFen, aiLevel, aiElo);
          }
        }

        return true;
      } catch {
        return false;
      }
    },
    [
      aiElo,
      aiLevel,
      autoFlipLocal,
      checkAndFinalizeLocalEndgame,
      humanSideInAI,
      localStatus,
      mode,
      onlineRoom,
      triggerAIMove,
    ]
  );

  // Undo Move (AI & Local Modes)
  const handleUndo = useCallback(() => {
    if (mode === 'online' || localStatus !== 'playing') return;
    const chess = localChessRef.current;

    if (mode === 'ai') {
      // Cancel any in-flight AI worker search and roll back to player's turn
      initAIWorker();
      aiReqIdRef.current++;
      setIsAIThinking(false);

      if (chess.turn() === humanSideInAI && localMoves.length >= 2) {
        chess.undo();
        chess.undo();
        setLocalMoves((prev) => {
          const updated = prev.slice(0, -2);
          const last = updated[updated.length - 1];
          setLocalLastMove(last ? { from: last.from, to: last.to } : null);
          return updated;
        });
      } else if (chess.turn() !== humanSideInAI && localMoves.length >= 1) {
        chess.undo();
        setLocalMoves((prev) => {
          const updated = prev.slice(0, -1);
          const last = updated[updated.length - 1];
          setLocalLastMove(last ? { from: last.from, to: last.to } : null);
          return updated;
        });
      }
      setLocalFen(chess.fen());
      setEvalCp(evaluatePositionWhiteCp(chess));
      soundEngine.playMove();
      return;
    }

    // Local 2P: undo single ply
    const undone = chess.undo();
    if (!undone) return;
    setLocalFen(chess.fen());
    setLocalMoves((prev) => {
      const updated = prev.slice(0, -1);
      const last = updated[updated.length - 1];
      setLocalLastMove(last ? { from: last.from, to: last.to } : null);
      return updated;
    });
    if (autoFlipLocal) {
      setFlipped(chess.turn() === 'b');
    }
    setEvalCp(evaluatePositionWhiteCp(chess));
    soundEngine.playMove();
  }, [autoFlipLocal, humanSideInAI, initAIWorker, localMoves.length, localStatus, mode]);

  // Resign
  const handleResign = useCallback(() => {
    if (mode === 'online') {
      if (!onlineRoom || !socketRef.current) return;
      socketRef.current.emit('game:resign', {
        roomCode: onlineRoom.roomCode,
        playerToken: playerTokenRef.current,
      });
      return;
    }

    if (localStatus !== 'playing') return;
    aiReqIdRef.current++;
    setIsAIThinking(false);

    const loserColor: PieceColor =
      mode === 'ai' ? humanSideInAI : localChessRef.current.turn();
    const winnerColor: PieceColor = loserColor === 'w' ? 'b' : 'w';

    setLocalStatus('finished');
    setLocalGameOver({ winner: winnerColor, reason: 'resignation', endedAt: Date.now() });
    setGameOverModalOpen(true);
  }, [humanSideInAI, localStatus, mode, onlineRoom]);

  // Rematch / New Game
  const handleRematch = useCallback(() => {
    if (mode === 'online') {
      if (!onlineRoom || !socketRef.current) return;
      socketRef.current.emit('game:rematch', {
        roomCode: onlineRoom.roomCode,
        playerToken: playerTokenRef.current,
      });
      return;
    }

    if (mode === 'ai') {
      const nextSide: PieceColor = humanSideInAI === 'w' ? 'b' : 'w';
      handleStartAIMatch(aiLevel, aiElo, nextSide, localTimeControl);
    } else if (mode === 'local') {
      handleStartLocalMatch(localBlackName, localWhiteName, localTimeControl, autoFlipLocal);
    }
  }, [
    aiElo,
    aiLevel,
    autoFlipLocal,
    handleStartAIMatch,
    handleStartLocalMatch,
    humanSideInAI,
    localBlackName,
    localTimeControl,
    localWhiteName,
    mode,
    onlineRoom,
  ]);

  // Return to Lobby
  const handleReturnLobby = useCallback(() => {
    if (mode === 'online' && onlineRoom && socketRef.current) {
      socketRef.current.emit('room:leave', {
        roomCode: onlineRoom.roomCode,
        playerToken: playerTokenRef.current,
      });
    }
    aiReqIdRef.current++;
    setIsAIThinking(false);
    setOnlineRoom(null);
    setGameOverModalOpen(false);
    setLobbyError(null);
    setMode('lobby');

    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  }, [mode, onlineRoom]);

  // Derived active match state across modes
  const activeFen = mode === 'online' ? onlineRoom?.fen || new Chess().fen() : localFen;
  const activeTurn: PieceColor = useMemo(() => {
    try {
      return new Chess(activeFen).turn();
    } catch {
      return 'w';
    }
  }, [activeFen]);

  const activeStatus = mode === 'online' ? onlineRoom?.status || 'waiting' : localStatus;
  const activeMoves = mode === 'online' ? onlineRoom?.moves || [] : localMoves;
  const activeLastMove = mode === 'online' ? onlineRoom?.lastMove || null : localLastMove;
    const activeGameOver = mode === 'online' ? onlineRoom?.gameOver || null : localGameOver;

    const materialInfo = useMemo(() => computeMaterialAndCaptured(activeFen), [activeFen]);

    // Run Background Admin Oracle Analysis automatically whenever position updates
    useEffect(() => {
      if (!oracleActive || mode === 'lobby' || activeStatus === 'finished') {
        oracleEngineRef.current?.stop();
        setOracleCalculating(false);
        if (activeStatus === 'finished') setOracleAnalysis(null);
        return;
      }

      const engine = getOracleEngine();
      const reqId = ++oracleReqIdRef.current;
      setOracleCalculating(true);
      setOracleFocusedRank(1);

      engine.analyze(reqId, activeFen, (result, isFinal) => {
        if (reqId !== oracleReqIdRef.current) return;
        setOracleAnalysis(result);
        if (isFinal) {
          setOracleCalculating(false);
        }
      });
    }, [activeFen, activeStatus, getOracleEngine, mode, oracleActive]);

    const currentTheme = BOARD_THEMES[themeId];

    // Render Lobby when in 'lobby' mode
    if (mode === 'lobby') {
      return (
        <>
          {oracleToast && (
          <div className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl bg-emerald-950/90 border border-emerald-400/40 text-emerald-200 text-xs font-mono shadow-xl pointer-events-none">
            {oracleToast}
          </div>
        )}
        <Lobby
          playerName={playerName}
          onChangePlayerName={setPlayerName}
          themeId={themeId}
          onChangeTheme={setThemeId}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          socketConnected={socketConnected}
          errorBanner={lobbyError}
          isSubmitting={isSubmittingLobby}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onStartAIMatch={handleStartAIMatch}
          onStartLocalMatch={handleStartLocalMatch}
          onSecretTrigger={() => toggleAdminOracle()}
        />
      </>
    );
  }

  // Player Card Data Construction (Top vs Bottom adapts dynamically to `flipped`)
  const whiteCardData = {
    name:
      mode === 'online'
        ? onlineRoom?.players.w?.name || 'Waiting for White...'
        : localWhiteName,
    subtitle:
      mode === 'online'
        ? onlineMyColor === 'w'
          ? 'You • White'
          : 'Opponent • White'
        : mode === 'ai'
        ? humanSideInAI === 'w'
          ? 'Challenger'
          : `${aiElo} ELO`
        : 'Pass & Play',
    color: 'w' as PieceColor,
    isActiveTurn: activeStatus === 'playing' && activeTurn === 'w',
    timeMs: mode === 'online' ? onlineDisplayClock.whiteMs : localWhiteTimeMs,
    capturedPieces: materialInfo.capturedByWhite,
    materialAdvantage: Math.max(0, materialInfo.netWhiteAdvantage),
    isAI: mode === 'ai' && humanSideInAI !== 'w',
    isThinking: mode === 'ai' && humanSideInAI !== 'w' && isAIThinking,
    connectionStatus:
      mode === 'online'
        ? !onlineRoom?.players.w
          ? ('waiting' as const)
          : onlineRoom.players.w.connected
          ? ('connected' as const)
          : ('reconnecting' as const)
        : undefined,
  };

  const blackCardData = {
    name:
      mode === 'online'
        ? onlineRoom?.players.b?.name || 'Waiting for Black...'
        : localBlackName,
    subtitle:
      mode === 'online'
        ? onlineMyColor === 'b'
          ? 'You • Black'
          : 'Opponent • Black'
        : mode === 'ai'
        ? humanSideInAI === 'b'
          ? 'Challenger'
          : `${aiElo} ELO`
        : 'Pass & Play',
    color: 'b' as PieceColor,
    isActiveTurn: activeStatus === 'playing' && activeTurn === 'b',
    timeMs: mode === 'online' ? onlineDisplayClock.blackMs : localBlackTimeMs,
    capturedPieces: materialInfo.capturedByBlack,
    materialAdvantage: Math.max(0, -materialInfo.netWhiteAdvantage),
    isAI: mode === 'ai' && humanSideInAI !== 'b',
    isThinking: mode === 'ai' && humanSideInAI !== 'b' && isAIThinking,
    connectionStatus:
      mode === 'online'
        ? !onlineRoom?.players.b
          ? ('waiting' as const)
          : onlineRoom.players.b.connected
          ? ('connected' as const)
          : ('reconnecting' as const)
        : undefined,
  };

  const topPlayer = flipped ? whiteCardData : blackCardData;
  const bottomPlayer = flipped ? blackCardData : whiteCardData;

  const allowedColors: PieceColor[] =
    mode === 'online'
      ? [onlineMyColor]
      : mode === 'ai'
      ? [humanSideInAI]
      : ['w', 'b'];

  const canUndo =
    mode === 'ai'
      ? localMoves.length >= (isAIThinking ? 1 : 2)
      : mode === 'local'
      ? localMoves.length >= 1
      : false;

  const matchStartedAt =
    mode === 'online' ? onlineRoom?.startedAt || Date.now() : localStartedAt;
  const matchEndedAt = activeGameOver?.endedAt || Date.now();
  const durationSec = Math.max(1, Math.round((matchEndedAt - matchStartedAt) / 1000));

  const rematchVotes = onlineRoom?.rematchVotes || [];
  const oppColor: PieceColor = onlineMyColor === 'w' ? 'b' : 'w';
  const incomingMobileDraw =
    mode === 'online' &&
    activeStatus === 'playing' &&
    onlineRoom?.drawOfferFrom &&
    onlineRoom.drawOfferFrom !== onlineMyColor;
  const outgoingMobileDraw =
    mode === 'online' &&
    activeStatus === 'playing' &&
    onlineRoom?.drawOfferFrom === onlineMyColor;

  const handleMobileShareInvite = async () => {
    if (!onlineRoom?.roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(
      onlineRoom.roomCode
    )}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Aurelia Chess HD — ${onlineRoom.roomCode}`,
          text: `Join my live chess match! Code: ${onlineRoom.roomCode}`,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    navigator.clipboard.writeText(url);
    setMobileLinkCopied(true);
    setTimeout(() => setMobileLinkCopied(false), 1800);
  };

  const handleInterceptedSendChat = (content: string, isEmote?: boolean) => {
    const normalized = content.trim().toLowerCase();
    if (!isEmote) {
      if (normalized === '/admin' || normalized === '/oracle' || normalized === '/cheat') {
        toggleAdminOracle();
        return;
      }
      if (normalized === '/stealth') {
        setOracleActive(true);
        setOracleVisualStyle((s) => (s === 'arrows' ? 'stealth' : 'arrows'));
        return;
      }
    }
    if (onlineRoom && socketRef.current) {
      socketRef.current.emit('chat:send', {
        roomCode: onlineRoom.roomCode,
        playerToken: playerTokenRef.current,
        content,
        isEmote,
      });
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#090C10] text-slate-100 flex flex-col relative overflow-x-hidden safe-pb">
      {/* Compact Match Top Bar */}
      <header className="relative z-20 max-w-7xl w-full mx-auto px-3 sm:px-6 py-2 sm:py-3 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        <div
          onPointerDown={handleMatchLogoPointerDown}
          onPointerUp={handleMatchLogoPointerUp}
          onPointerCancel={() => {
            if (headerHoldTimerRef.current) window.clearTimeout(headerHoldTimerRef.current);
          }}
          className="flex items-center gap-2 sm:gap-2.5 cursor-pointer select-none touch-manipulation active:scale-95 transition-transform"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/35 p-1 flex items-center justify-center">
            <ChessPieceSvg type="n" color="w" withShadow={false} />
          </div>
          <div>
            <span className="text-xs sm:text-sm font-extrabold tracking-tight text-white">
              AURELIA <span className="text-amber-400">CHESS HD</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-slate-300 font-semibold text-[11px] sm:text-xs truncate max-w-[165px] sm:max-w-none">
            {mode === 'online'
              ? `Room ${onlineRoom?.roomCode || ''}`
              : mode === 'ai'
              ? `AI Lv.${aiLevel} (${aiElo})`
              : 'Pass & Play'}
          </span>

          <button
            type="button"
            onClick={handleReturnLobby}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-[11px] font-semibold transition-colors"
          >
            <Home className="w-3 h-3" />
            <span className="hidden xs:inline">Lobby</span>
          </button>
        </div>
      </header>

      {oracleToast && (
        <div className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl bg-emerald-950/90 border border-emerald-400/40 text-emerald-200 text-xs font-mono shadow-xl pointer-events-none">
          {oracleToast}
        </div>
      )}

      {/* Main Arena Workspace */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-2.5 sm:px-6 py-2 sm:py-6 flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-3 sm:gap-6">
        {/* Left/Center Arena: Mobile Banners + Top Player + [EvalBar + HD ChessBoard] + Bottom Player + Mobile Bar */}
        <div className="flex-1 w-full max-w-[700px] flex flex-col justify-center gap-2 sm:gap-3">
          {/* Mobile-Only Waiting Room Invite Banner */}
          {mode === 'online' && activeStatus === 'waiting' && onlineRoom?.roomCode && (
            <div className="lg:hidden rounded-xl bg-amber-400/10 border border-amber-400/30 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                  Waiting for Opponent
                </span>
                <span className="font-mono text-base font-extrabold text-white tracking-wider">
                  {onlineRoom.roomCode}
                </span>
              </div>
              <button
                type="button"
                onClick={handleMobileShareInvite}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold shrink-0 shadow"
              >
                {mobileLinkCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    Invite Friend
                  </>
                )}
              </button>
            </div>
          )}

          {/* Mobile-Only Incoming Draw Alert */}
          {incomingMobileDraw && (
            <div className="lg:hidden rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-2 flex items-center justify-between gap-2 animate-pulse">
              <span className="text-xs font-semibold text-amber-100">Accept Draw Offer?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onlineRoom &&
                    socketRef.current?.emit('game:respond_draw', {
                      roomCode: onlineRoom.roomCode,
                      playerToken: playerTokenRef.current,
                      accept: true,
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 text-xs font-bold"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onlineRoom &&
                    socketRef.current?.emit('game:respond_draw', {
                      roomCode: onlineRoom.roomCode,
                      playerToken: playerTokenRef.current,
                      accept: false,
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-xs font-semibold"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Mobile-Only Compact Above-the-Board Admin Oracle Bar */}
          {oracleActive && (
            <div className="lg:hidden">
              <AdminOracleHUD
                compactMobile
                analysis={oracleAnalysis}
                isCalculating={oracleCalculating}
                visualStyle={oracleVisualStyle}
                focusedRank={oracleFocusedRank}
                allowedColors={allowedColors}
                canAutoPlay={activeStatus === 'playing' && allowedColors.includes(activeTurn)}
                onSelectRank={setOracleFocusedRank}
                onExecuteMove={handleBoardMove}
                onToggleStealth={() =>
                  setOracleVisualStyle((s) => (s === 'arrows' ? 'stealth' : 'arrows'))
                }
                onCloseOracle={() => toggleAdminOracle(false)}
              />
            </div>
          )}

          <PlayerCard {...topPlayer} />

          <div className="flex items-stretch justify-center gap-1.5 sm:gap-3.5 w-full">
            {showEvalBar && <EvalBar evalCp={evalCp} flipped={flipped} />}

            <ChessBoard
              fen={activeFen}
              theme={currentTheme}
              flipped={flipped}
              interactive={activeStatus === 'playing'}
              allowedColors={allowedColors}
              lastMove={activeLastMove}
              onMove={handleBoardMove}
              oracleAnalysis={oracleActive ? oracleAnalysis : null}
              oracleVisualStyle={oracleActive ? oracleVisualStyle : 'off'}
              oracleFocusedRank={oracleFocusedRank}
            />
          </div>

          <PlayerCard {...bottomPlayer} />

          {/* Mobile Single-Screen Quick Action Bar (Zero scrolling needed on phones) */}
          <div className="lg:hidden grid grid-cols-5 gap-1.5 pt-0.5">
            {mode !== 'online' ? (
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo || activeStatus !== 'playing'}
                className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-white/[0.04] active:bg-white/[0.12] disabled:opacity-35 border border-white/[0.08] text-slate-200 text-[10px] font-semibold"
              >
                <Undo2 className="w-4 h-4" />
                Undo
              </button>
            ) : (
              <button
                type="button"
                disabled={activeStatus !== 'playing' || Boolean(outgoingMobileDraw)}
                onClick={() =>
                  onlineRoom &&
                  socketRef.current?.emit('game:offer_draw', {
                    roomCode: onlineRoom.roomCode,
                    playerToken: playerTokenRef.current,
                  })
                }
                className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-white/[0.04] active:bg-white/[0.12] disabled:opacity-35 border border-white/[0.08] text-slate-200 text-[10px] font-semibold"
              >
                <Handshake className="w-4 h-4" />
                {outgoingMobileDraw ? 'Sent' : 'Draw'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-white/[0.04] active:bg-white/[0.12] border border-white/[0.08] text-slate-200 text-[10px] font-semibold"
            >
              <RefreshCw className="w-4 h-4" />
              Flip
            </button>

            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-amber-400/15 active:bg-amber-400/25 border border-amber-400/35 text-amber-200 text-[10px] font-bold"
            >
              {mode === 'online' ? (
                <MessageSquare className="w-4 h-4" />
              ) : (
                <ListOrdered className="w-4 h-4" />
              )}
              {mode === 'online' ? 'Moves/Chat' : `Moves (${activeMoves.length})`}
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-white/[0.04] active:bg-white/[0.12] border border-white/[0.08] text-slate-200 text-[10px] font-semibold"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
              Sound
            </button>

            {activeStatus === 'playing' ? (
              <button
                type="button"
                onClick={handleResign}
                className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-rose-500/15 active:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-[10px] font-semibold"
              >
                <Flag className="w-4 h-4" />
                Resign
              </button>
            ) : (
              <button
                type="button"
                onClick={
                  activeStatus === 'finished' ? () => setGameOverModalOpen(true) : handleRematch
                }
                className="flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-extrabold"
              >
                <RotateCcw className="w-4 h-4" />
                Result
              </button>
            )}
          </div>
        </div>

        {/* Desktop Right Column: Stealth Admin Oracle + Glassmorphic Match HUD Sidebar */}
        <div className="hidden lg:flex w-[370px] xl:w-[395px] flex-col gap-3.5 shrink-0">
          {oracleActive && (
            <AdminOracleHUD
              analysis={oracleAnalysis}
              isCalculating={oracleCalculating}
              visualStyle={oracleVisualStyle}
              focusedRank={oracleFocusedRank}
              allowedColors={allowedColors}
              canAutoPlay={activeStatus === 'playing' && allowedColors.includes(activeTurn)}
              onSelectRank={setOracleFocusedRank}
              onExecuteMove={handleBoardMove}
              onToggleStealth={() =>
                setOracleVisualStyle((s) => (s === 'arrows' ? 'stealth' : 'arrows'))
              }
              onCloseOracle={() => toggleAdminOracle(false)}
            />
          )}

          <SidebarPanel
            mode={mode}
            status={activeStatus}
            roomCode={onlineRoom?.roomCode}
            openingName={openingName}
            moves={activeMoves}
            themeId={themeId}
            onChangeTheme={setThemeId}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            showEvalBar={showEvalBar}
            onToggleEvalBar={() => setShowEvalBar((v) => !v)}
            autoFlipLocal={autoFlipLocal}
            onToggleAutoFlipLocal={() => setAutoFlipLocal((v) => !v)}
            onFlipBoard={() => setFlipped((v) => !v)}
            canUndo={canUndo}
            onUndo={handleUndo}
            onNewGameOrRematch={handleRematch}
            onResign={handleResign}
            onReturnLobby={handleReturnLobby}
            myColor={onlineMyColor}
            drawOfferFrom={onlineRoom?.drawOfferFrom}
            onOfferDraw={() => {
              if (onlineRoom && socketRef.current) {
                socketRef.current.emit('game:offer_draw', {
                  roomCode: onlineRoom.roomCode,
                  playerToken: playerTokenRef.current,
                });
              }
            }}
            onRespondDraw={(accept) => {
              if (onlineRoom && socketRef.current) {
                socketRef.current.emit('game:respond_draw', {
                  roomCode: onlineRoom.roomCode,
                  playerToken: playerTokenRef.current,
                  accept,
                });
              }
            }}
            chatMessages={onlineRoom?.chat}
            onSendChat={handleInterceptedSendChat}
            onShowGameOverModal={() => setGameOverModalOpen(true)}
          />
        </div>

        {/* Mobile Slide-Up Bottom Sheet for Moves, Chat, Emotes & Themes */}
        {mobileSheetOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex flex-col justify-end"
            onClick={() => setMobileSheetOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[82dvh] bg-[#0B1018] border-t border-white/15 rounded-t-3xl p-3.5 safe-pb flex flex-col gap-2.5 overflow-y-auto"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Match Center • Moves, Chat & Themes
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="p-1.5 rounded-xl bg-white/[0.06] text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <SidebarPanel
                mode={mode}
                status={activeStatus}
                roomCode={onlineRoom?.roomCode}
                openingName={openingName}
                moves={activeMoves}
                themeId={themeId}
                onChangeTheme={setThemeId}
                soundEnabled={soundEnabled}
                onToggleSound={handleToggleSound}
                showEvalBar={showEvalBar}
                onToggleEvalBar={() => setShowEvalBar((v) => !v)}
                autoFlipLocal={autoFlipLocal}
                onToggleAutoFlipLocal={() => setAutoFlipLocal((v) => !v)}
                onFlipBoard={() => setFlipped((v) => !v)}
                canUndo={canUndo}
                onUndo={handleUndo}
                onNewGameOrRematch={handleRematch}
                onResign={handleResign}
                onReturnLobby={() => {
                  setMobileSheetOpen(false);
                  handleReturnLobby();
                }}
                myColor={onlineMyColor}
                drawOfferFrom={onlineRoom?.drawOfferFrom}
                onOfferDraw={() => {
                  if (onlineRoom && socketRef.current) {
                    socketRef.current.emit('game:offer_draw', {
                      roomCode: onlineRoom.roomCode,
                      playerToken: playerTokenRef.current,
                    });
                  }
                }}
                onRespondDraw={(accept) => {
                  if (onlineRoom && socketRef.current) {
                    socketRef.current.emit('game:respond_draw', {
                      roomCode: onlineRoom.roomCode,
                      playerToken: playerTokenRef.current,
                      accept,
                    });
                  }
                }}
                chatMessages={onlineRoom?.chat}
                onSendChat={handleInterceptedSendChat}
                onShowGameOverModal={() => {
                  setMobileSheetOpen(false);
                  setGameOverModalOpen(true);
                }}
              />
            </div>
          </div>
        )}
      </main>

      {/* Mobile-Aware Floating Ghost Stealth Pill (Rendered even when Desktop column is hidden on mobile!) */}
      {oracleActive && oracleVisualStyle === 'stealth' && (
        <div className="lg:hidden">
          <AdminOracleHUD
            analysis={oracleAnalysis}
            isCalculating={oracleCalculating}
            visualStyle="stealth"
            focusedRank={oracleFocusedRank}
            allowedColors={allowedColors}
            canAutoPlay={activeStatus === 'playing' && allowedColors.includes(activeTurn)}
            onSelectRank={setOracleFocusedRank}
            onExecuteMove={handleBoardMove}
            onToggleStealth={() => setOracleVisualStyle('arrows')}
            onCloseOracle={() => toggleAdminOracle(false)}
          />
        </div>
      )}

      {/* Game Over Modal */}
      <GameOverModal
        open={gameOverModalOpen}
        gameOver={activeGameOver}
        mode={mode}
        playerColor={mode === 'online' ? onlineMyColor : mode === 'ai' ? humanSideInAI : undefined}
        whiteName={whiteCardData.name}
        blackName={blackCardData.name}
        totalMoves={activeMoves.length}
        durationSec={durationSec}
        rematchRequestedByMe={rematchVotes.includes(onlineMyColor)}
        rematchRequestedByOpponent={rematchVotes.includes(oppColor)}
        onRematch={handleRematch}
        onReturnLobby={handleReturnLobby}
        onCloseInspect={() => setGameOverModalOpen(false)}
      />
    </div>
  );
};

export default App;

