import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  Check,
  Copy,
  Flag,
  Handshake,
  Home,
  Link2,
  MessageSquare,
  Palette,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOARD_THEMES,
  QUICK_CHAT_PHRASES,
  QUICK_EMOTES,
} from '../constants/themes';
import {
  BoardThemeId,
  ChatMessage,
  GameMode,
  MoveRecord,
  PieceColor,
} from '../types/chess';

interface SidebarPanelProps {
  mode: GameMode;
  status: 'waiting' | 'playing' | 'finished';
  roomCode?: string;
  openingName?: string | null;
  moves: MoveRecord[];
  themeId: BoardThemeId;
  onChangeTheme: (id: BoardThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  showEvalBar: boolean;
  onToggleEvalBar: () => void;
  autoFlipLocal: boolean;
  onToggleAutoFlipLocal: () => void;
  onFlipBoard: () => void;
  canUndo: boolean;
  onUndo: () => void;
  onNewGameOrRematch: () => void;
  onResign: () => void;
  onReturnLobby: () => void;
  // Multiplayer-specific
  myColor?: PieceColor;
  drawOfferFrom?: PieceColor | null;
  onOfferDraw?: () => void;
  onRespondDraw?: (accept: boolean) => void;
  chatMessages?: ChatMessage[];
  onSendChat?: (content: string, isEmote?: boolean) => void;
  onShowGameOverModal?: () => void;
}

export const SidebarPanel: React.FC<SidebarPanelProps> = ({
  mode,
  status,
  roomCode,
  openingName,
  moves,
  themeId,
  onChangeTheme,
  soundEnabled,
  onToggleSound,
  showEvalBar,
  onToggleEvalBar,
  autoFlipLocal,
  onToggleAutoFlipLocal,
  onFlipBoard,
  canUndo,
  onUndo,
  onNewGameOrRematch,
  onResign,
  onReturnLobby,
  myColor,
  drawOfferFrom,
  onOfferDraw,
  onRespondDraw,
  chatMessages = [],
  onSendChat,
  onShowGameOverModal,
}) => {
  const movesEndRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [activeTab, setActiveTab] = useState<'moves' | 'chat'>('moves');
  const [chatInput, setChatInput] = useState('');

  // Pair moves into Standard Algebraic Notation rows: [{ moveNumber: 1, white: MoveRecord, black?: MoveRecord }]
  const movePairs = useMemo(() => {
    const pairs: { num: number; w?: MoveRecord; b?: MoveRecord }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        w: moves[i],
        b: moves[i + 1],
      });
    }
    return pairs;
  }, [moves]);

  useEffect(() => {
    movesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [moves.length]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length, activeTab]);

  const copyRoomCode = () => {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode);
    setCopiedType('code');
    setTimeout(() => setCopiedType(null), 1800);
  };

  const copyInviteLink = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(
      roomCode
    )}`;
    if (typeof navigator.share === 'function' && window.matchMedia('(max-width: 768px)').matches) {
      try {
        await navigator.share({
          title: `Aurelia Chess HD — Room ${roomCode}`,
          text: `Join my live chess match! Room Code: ${roomCode}`,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard if share sheet dismissed
      }
    }
    navigator.clipboard.writeText(url);
    setCopiedType('link');
    setTimeout(() => setCopiedType(null), 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !onSendChat) return;
    onSendChat(chatInput.trim(), false);
    setChatInput('');
  };

  const incomingDrawOffer =
    mode === 'online' && status === 'playing' && drawOfferFrom && myColor && drawOfferFrom !== myColor;
  const outgoingDrawOffer =
    mode === 'online' && status === 'playing' && drawOfferFrom && myColor && drawOfferFrom === myColor;

  return (
    <aside className="w-full flex flex-col gap-3.5 flex-1">
      {/* Online Room Invite Banner (Always shown when waiting, compact when playing) */}
      {mode === 'online' && roomCode && (
        <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/[0.08] p-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10.5px] font-semibold uppercase tracking-widest text-amber-400">
                {status === 'waiting' ? 'Waiting for Opponent' : 'Live Multiplayer Room'}
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono text-xl font-extrabold tracking-wider text-white">
                  {roomCode}
                </span>
                <button
                  type="button"
                  onClick={copyRoomCode}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/10 transition-colors"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Code
                    </>
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={copyInviteLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/35 transition-all"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Link Copied!
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  Copy Invite Link
                </>
              )}
            </button>
          </div>

          {status === 'waiting' && (
            <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
              Share this room code or invite link with a friend. The match and server clock will
              begin automatically once they join.
            </p>
          )}
        </div>
      )}

      {/* Incoming Draw Offer Alert */}
      {incomingDrawOffer && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-3.5 flex items-center justify-between gap-3 animate-pulse">
          <div className="text-xs font-semibold text-amber-100">
            Opponent offered a Draw. Accept?
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onRespondDraw?.(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespondDraw?.(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Main Glassmorphic HUD Card: Tabs (Moves / Chat) + History + Controls */}
      <div className="flex-1 flex flex-col rounded-2xl bg-white/[0.035] backdrop-blur-xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden min-h-[380px] max-h-[600px]">
        {/* Header Bar / Mode Tabs */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07] bg-black/20">
          {mode === 'online' ? (
            <div className="flex items-center gap-1.5 bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setActiveTab('moves')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'moves'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Moves ({moves.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'chat'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chat ({chatMessages.length})
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Move History
              </span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                ({moves.length} ply)
              </span>
            </div>
          )}

          {openingName && (
            <span
              className="text-[11px] font-medium text-amber-300/90 bg-amber-500/10 border border-amber-400/20 px-2.5 py-0.5 rounded-full truncate max-w-[175px]"
              title={openingName}
            >
              {openingName}
            </span>
          )}
        </div>

        {/* Content Body: Either SAN Move List OR Quick Chat & Emote Panel */}
        {activeTab === 'moves' || mode !== 'online' ? (
          <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-1 custom-scrollbar">
            {movePairs.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center px-4">
                <p className="text-xs font-medium text-slate-400">
                  No moves recorded yet.
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Drag & drop a piece or click a square to begin.
                </p>
              </div>
            ) : (
              movePairs.map((pair, idx) => {
                const isLatestRow = idx === movePairs.length - 1;
                return (
                  <div
                    key={pair.num}
                    className={`grid grid-cols-[42px_1fr_1fr] items-center px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums ${
                      isLatestRow ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="text-slate-500 font-semibold">{pair.num}.</span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded ${
                        isLatestRow && !pair.b
                          ? 'text-amber-300 bg-amber-400/10 w-fit'
                          : 'text-slate-200'
                      }`}
                    >
                      {pair.w?.san || ''}
                    </span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded ${
                        isLatestRow && pair.b
                          ? 'text-amber-300 bg-amber-400/10 w-fit'
                          : 'text-slate-300'
                      }`}
                    >
                      {pair.b?.san || ''}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={movesEndRef} />
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2 custom-scrollbar">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`text-xs rounded-xl px-3 py-2 ${
                    msg.senderColor === 'system'
                      ? 'bg-white/[0.03] text-slate-400 italic text-center py-1.5'
                      : 'bg-white/[0.05] border border-white/[0.06]'
                  }`}
                >
                  {msg.senderColor !== 'system' && (
                    <span
                      className={`font-bold mr-1.5 ${
                        msg.senderColor === 'w' ? 'text-amber-300' : 'text-sky-300'
                      }`}
                    >
                      {msg.senderName}:
                    </span>
                  )}
                  <span className={msg.isEmote ? 'text-lg align-middle' : 'text-slate-200'}>
                    {msg.content}
                  </span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Emote Bar + Quick Phrases + Input */}
            <div className="p-2.5 border-t border-white/[0.07] bg-black/25 space-y-2">
              <div className="flex items-center justify-between gap-1">
                {QUICK_EMOTES.map((emote) => (
                  <button
                    key={emote}
                    type="button"
                    onClick={() => onSendChat?.(emote, true)}
                    className="flex-1 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.12] text-base transition-transform active:scale-95"
                  >
                    {emote}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {QUICK_CHAT_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => onSendChat?.(phrase, false)}
                    className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/[0.05] hover:bg-amber-400/20 text-slate-300 hover:text-amber-200 border border-white/[0.08] transition-colors"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Send message..."
                  maxLength={120}
                  className="flex-1 bg-white/[0.05] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                />
                <button
                  type="submit"
                  className="p-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Compact Quick Emote Strip even while viewing Moves in Online Mode */}
        {mode === 'online' && activeTab === 'moves' && status === 'playing' && (
          <div className="px-3 py-2 border-t border-white/[0.06] bg-black/20 flex items-center justify-between gap-1.5">
            <span className="text-[10.5px] text-slate-400 font-medium shrink-0">Quick:</span>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {QUICK_EMOTES.slice(0, 4).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    onSendChat?.(em, true);
                    setActiveTab('chat');
                  }}
                  className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.12] text-sm transition-colors"
                >
                  {em}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onSendChat?.('Good luck!', false);
                  setActiveTab('chat');
                }}
                className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.12] text-[10.5px] text-slate-300 shrink-0"
              >
                GL!
              </button>
              <button
                type="button"
                onClick={() => {
                  onSendChat?.('Well played!', false);
                  setActiveTab('chat');
                }}
                className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.12] text-[10.5px] text-slate-300 shrink-0"
              >
                WP!
              </button>
            </div>
          </div>
        )}

        {/* Instant Board Theme Switcher */}
        <div className="px-3.5 py-2.5 border-t border-white/[0.07] bg-black/20 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            Board HD
          </span>
          <div className="flex items-center gap-1.5">
            {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
              const t = BOARD_THEMES[id];
              const active = themeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  title={t.name}
                  className={`group relative flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-semibold transition-all ${
                    active
                      ? 'bg-white/[0.12] border-amber-400/60 text-white shadow'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${t.lightSquare} 50%, ${t.darkSquare} 50%)`,
                    }}
                  />
                  <span className="hidden sm:inline">{t.name.split(' ')[1]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Utility & Match Action Toolbar */}
        <div className="p-3 border-t border-white/[0.08] bg-black/35 space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {mode !== 'online' && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo || status !== 'playing'}
                title="Undo Move"
                className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-35 border border-white/[0.07] text-slate-200 text-[10.5px] font-medium transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
            )}

            <button
              type="button"
              onClick={onFlipBoard}
              title="Flip Board Orientation"
              className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-slate-200 text-[10.5px] font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Flip
            </button>

            <button
              type="button"
              onClick={onToggleEvalBar}
              title="Toggle Live Evaluation Bar"
              className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl border text-[10.5px] font-medium transition-colors ${
                showEvalBar
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-200'
                  : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.07] text-slate-300'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              Eval
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title="Toggle Procedural HD Audio"
              className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl border text-[10.5px] font-medium transition-colors ${
                soundEnabled
                  ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
                  : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.07] text-slate-400'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Sound
            </button>

            {mode === 'online' && (
              <button
                type="button"
                onClick={onOfferDraw}
                disabled={status !== 'playing' || Boolean(outgoingDrawOffer)}
                title="Offer Draw to Opponent"
                className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-40 border border-white/[0.07] text-slate-200 text-[10.5px] font-medium transition-colors"
              >
                <Handshake className="w-3.5 h-3.5" />
                {outgoingDrawOffer ? 'Offered' : 'Draw'}
              </button>
            )}
          </div>

          {mode === 'local' && (
            <button
              type="button"
              onClick={onToggleAutoFlipLocal}
              className={`w-full py-1.5 px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-colors ${
                autoFlipLocal
                  ? 'bg-amber-400/12 border-amber-400/35 text-amber-200'
                  : 'bg-white/[0.03] border-white/[0.07] text-slate-400'
              }`}
            >
              <span>Auto-Flip Board After Every Move</span>
              <span className="font-bold">{autoFlipLocal ? 'ON' : 'OFF'}</span>
            </button>
          )}

          {/* Primary Match Actions */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            {status === 'playing' ? (
              <button
                type="button"
                onClick={onResign}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/30 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                Resign
              </button>
            ) : (
              <button
                type="button"
                onClick={status === 'finished' && onShowGameOverModal ? onShowGameOverModal : onNewGameOrRematch}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {status === 'finished' ? 'Match Result' : 'New Game'}
              </button>
            )}

            <button
              type="button"
              onClick={onReturnLobby}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/10 transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              Lobby
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

