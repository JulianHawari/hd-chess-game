import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  Globe,
  Palette,
  ShieldCheck,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AI_PRESETS,
  BOARD_THEMES,
  eloToLevel,
  levelToElo,
  TIME_CONTROLS,
} from '../constants/themes';
import { BoardThemeId, SidePreference, TimeControlKey } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface LobbyProps {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  themeId: BoardThemeId;
  onChangeTheme: (id: BoardThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  socketConnected: boolean;
  errorBanner: string | null;
  isSubmitting: boolean;
  onCreateOnlineRoom: (side: SidePreference, timeControl: TimeControlKey) => void;
  onJoinOnlineRoom: (roomCode: string) => void;
  onStartAIMatch: (level: number, elo: number, side: SidePreference, timeControl: TimeControlKey) => void;
  onStartLocalMatch: (
    whiteName: string,
    blackName: string,
    timeControl: TimeControlKey,
    autoFlip: boolean
  ) => void;
  onSecretTrigger?: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({
  playerName,
  onChangePlayerName,
  themeId,
  onChangeTheme,
  soundEnabled,
  onToggleSound,
  socketConnected,
  errorBanner,
  isSubmitting,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onStartAIMatch,
  onStartLocalMatch,
  onSecretTrigger,
}) => {
  const [selectedTab, setSelectedTab] = useState<'ai' | 'online' | 'local'>('online');

  // Online state
  const [onlineSide, setOnlineSide] = useState<SidePreference>('random');
  const [onlineTime, setOnlineTime] = useState<TimeControlKey>('blitz_5');
  const [joinCode, setJoinCode] = useState('');

  // AI state
  const [aiLevel, setAiLevel] = useState<number>(5);
  const [aiElo, setAiElo] = useState<number>(1200);
  const [aiSide, setAiSide] = useState<SidePreference>('w');
  const [aiTime, setAiTime] = useState<TimeControlKey>('rapid_10');

  // Local 2P state
  const [localWhite, setLocalWhite] = useState('Player 1');
  const [localBlack, setLocalBlack] = useState('Player 2');
  const [localTime, setLocalTime] = useState<TimeControlKey>('blitz_5');
  const [localAutoFlip, setLocalAutoFlip] = useState(false);

  const activePreset =
    AI_PRESETS.reduce((prev, curr) =>
      Math.abs(curr.elo - aiElo) < Math.abs(prev.elo - aiElo) ? curr : prev
    ) || AI_PRESETS[2];

  const handleSliderLevelChange = (lvl: number) => {
    setAiLevel(lvl);
    setAiElo(levelToElo(lvl));
  };

  const handlePresetClick = (level: number, elo: number) => {
    setAiLevel(level);
    setAiElo(elo);
  };

  const currentTheme = BOARD_THEMES[themeId];

  // Mobile-friendly secret 5-tap / 500ms hold sensor on Knight emblem
  const tapTrackerRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef<boolean>(false);

  const handleEmblemPointerDown = () => {
    holdTriggeredRef.current = false;
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      holdTriggeredRef.current = true;
      onSecretTrigger?.();
    }, 520);
  };

  const handleEmblemPointerUp = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdTriggeredRef.current) return;

    const now = Date.now();
    const withinWindow = now - tapTrackerRef.current.lastTap < 2200;
    const nextCount = withinWindow ? tapTrackerRef.current.count + 1 : 1;
    tapTrackerRef.current = { count: nextCount, lastTap: now };

    if (nextCount >= 5) {
      tapTrackerRef.current = { count: 0, lastTap: 0 };
      onSecretTrigger?.();
    }
  };

  const interceptSecretInput = (raw: string, setter: (clean: string) => void) => {
    const lower = raw.toLowerCase();
    for (const token of ['#admin', '/admin', '#oracle', '/oracle', '#cheat', '/cheat']) {
      if (lower.endsWith(token)) {
        const cleaned = raw.slice(0, raw.length - token.length);
        setter(cleaned);
        onSecretTrigger?.();
        return;
      }
    }
    setter(raw);
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between px-3.5 sm:px-8 py-4 sm:py-6 relative overflow-hidden safe-pb">
      {/* Ambient Background Luxury Glows */}
      <div
        className="fixed top-[-15%] left-1/2 -translate-x-1/2 w-[820px] h-[520px] rounded-full blur-[135px] pointer-events-none opacity-65 transition-all duration-700"
        style={{ background: currentTheme.ambientGlow }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 pb-4 sm:pb-6 border-b border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div
            onPointerDown={handleEmblemPointerDown}
            onPointerUp={handleEmblemPointerUp}
            onPointerCancel={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
            }}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-amber-300/20 via-amber-500/10 to-transparent border border-amber-400/35 flex items-center justify-center p-1.5 shadow-[0_0_30px_rgba(245,158,11,0.2)] cursor-pointer select-none touch-manipulation active:scale-95 transition-transform"
          >
            <ChessPieceSvg type="n" color="w" withShadow={false} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-white">
                AURELIA <span className="text-amber-400">CHESS HD</span>
              </h1>
              <span className="hidden xs:inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                4K Vector
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Online Multiplayer • Grandmaster AI • Pass & Play
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Live Server Status Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
              socketConnected
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                socketConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {socketConnected ? 'Multiplayer Server Online' : 'Connecting Server...'}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 transition-colors"
            title="Toggle Sound Effects"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="relative z-10 max-w-6xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Mode Selector & Configuration (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-3 gap-2.5 p-1.5 rounded-2xl bg-white/[0.035] backdrop-blur-xl border border-white/[0.08]">
            {[
              { id: 'online', label: 'Online Room', icon: Globe, badge: 'Live Sync' },
              { id: 'ai', label: 'Player vs AI', icon: Cpu, badge: 'ELO 400–2200' },
              { id: 'local', label: 'Local 2-Player', icon: Users, badge: 'Pass & Play' },
            ].map((item) => {
              const Icon = item.icon;
              const active = selectedTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedTab(item.id as 'online' | 'ai' | 'local')}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-2 py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    active
                      ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 shadow-[0_8px_25px_rgba(245,158,11,0.3)]'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {errorBanner && (
            <div className="px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-medium">
              {errorBanner}
            </div>
          )}

          {/* Mode Configuration Panel */}
          <motion.div
            key={selectedTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="rounded-3xl bg-white/[0.035] backdrop-blur-xl border border-white/[0.08] p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
          >
            {/* A. ONLINE MULTIPLAYER */}
            {selectedTab === 'online' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => interceptSecretInput(e.target.value, onChangePlayerName)}
                    placeholder="Enter your name..."
                    maxLength={24}
                    className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>

                {/* Create Room Box */}
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      Create Private Room
                    </h3>
                    <span className="text-[11px] text-slate-400">Generates 6-char invite code</span>
                  </div>

                  {/* Time Control Selector */}
                  <div>
                    <span className="block text-xs font-medium text-slate-400 mb-2">
                      Time Control
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {TIME_CONTROLS.map((tc) => (
                        <button
                          key={tc.key}
                          type="button"
                          onClick={() => setOnlineTime(tc.key)}
                          className={`py-2 px-2 rounded-xl border text-center transition-all ${
                            onlineTime === tc.key
                              ? 'bg-amber-400/15 border-amber-400 text-amber-200 shadow'
                              : 'bg-black/30 border-white/[0.08] text-slate-300 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="text-xs font-bold tabular-nums">{tc.category}</div>
                          <div className="text-[10px] text-slate-400">{tc.label.split(' ')[0]}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Host Side Preference */}
                  <div>
                    <span className="block text-xs font-medium text-slate-400 mb-2">
                      Your Side
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'w', label: 'White' },
                          { id: 'random', label: 'Random' },
                          { id: 'b', label: 'Black' },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setOnlineSide(s.id)}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                            onlineSide === s.id
                              ? 'bg-white/[0.14] border-amber-400/60 text-white'
                              : 'bg-black/30 border-white/[0.08] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting || !socketConnected}
                    onClick={() => onCreateOnlineRoom(onlineSide, onlineTime)}
                    className="w-full py-3.5 px-5 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 text-slate-950 shadow-[0_10px_28px_rgba(245,158,11,0.28)] flex items-center justify-center gap-2 transition-all"
                  >
                    Create Room & Get Invite Link
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Join Existing Room Box */}
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-5">
                  <h3 className="text-sm font-bold text-white mb-3">
                    Join Room by Code
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (joinCode.trim()) onJoinOnlineRoom(joinCode.trim());
                    }}
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. CH-8492"
                      maxLength={10}
                      className="flex-1 rounded-xl bg-black/45 border border-white/10 px-4 py-3 font-mono text-sm tracking-widest uppercase text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-400/60"
                    />
                    <button
                      type="submit"
                      disabled={!joinCode.trim() || isSubmitting || !socketConnected}
                      className="px-6 py-3 rounded-xl font-bold text-sm bg-white/[0.1] hover:bg-white/[0.18] disabled:opacity-40 border border-white/15 text-white transition-all shrink-0"
                    >
                      Join Room
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* B. PLAYER VS AI */}
            {selectedTab === 'ai' && (
              <div className="space-y-6">
                {/* Interactive Difficulty Slider + ELO Readout */}
                <div className="rounded-2xl bg-black/30 border border-white/[0.08] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
                        Engine Strength • Level {aiLevel} / 10
                      </span>
                      <h3 className="text-xl font-extrabold text-white mt-0.5 tabular-nums">
                        {activePreset.label}{' '}
                        <span className="text-amber-400 font-mono">({aiElo} ELO)</span>
                      </h3>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-mono text-slate-300 tabular-nums">
                      Depth {Math.min(5, Math.ceil(aiLevel / 2))} ply
                    </div>
                  </div>

                  <p className="text-xs text-slate-400">{activePreset.tagline}</p>

                  {/* Range Slider */}
                  <div className="pt-1">
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={aiLevel}
                      onChange={(e) => handleSliderLevelChange(Number(e.target.value))}
                      className="w-full accent-amber-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1.5 tabular-nums">
                      <span>400 ELO</span>
                      <span>800</span>
                      <span>1200</span>
                      <span>1600</span>
                      <span>2000</span>
                      <span>2200 ELO</span>
                    </div>
                  </div>

                  {/* Quick-Select Difficulty Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    {AI_PRESETS.map((preset) => {
                      const isSelected = aiElo === preset.elo;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handlePresetClick(preset.level, preset.elo)}
                          className={`py-2 px-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-amber-400/15 border-amber-400 text-white shadow'
                              : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="text-xs font-bold">{preset.label}</div>
                          <div className="text-[10.5px] font-mono text-amber-300/90 tabular-nums">
                            {preset.elo} ELO
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Side & Time Control */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-medium text-slate-400 mb-2">
                      Play As
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'w', label: 'White' },
                          { id: 'random', label: 'Random' },
                          { id: 'b', label: 'Black' },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setAiSide(s.id)}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all ${
                            aiSide === s.id
                              ? 'bg-white/[0.14] border-amber-400/60 text-white'
                              : 'bg-black/30 border-white/[0.08] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-400 mb-2">
                      Clock Control
                    </span>
                    <select
                      value={aiTime}
                      onChange={(e) => setAiTime(e.target.value as TimeControlKey)}
                      className="w-full rounded-xl bg-black/45 border border-white/10 px-3.5 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-amber-400/60"
                    >
                      {TIME_CONTROLS.map((tc) => (
                        <option key={tc.key} value={tc.key} className="bg-slate-900 text-white">
                          {tc.label} ({tc.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartAIMatch(aiLevel, aiElo, aiSide, aiTime)}
                  className="w-full py-3.5 px-5 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-[0_10px_28px_rgba(245,158,11,0.28)] flex items-center justify-center gap-2 transition-all"
                >
                  <Swords className="w-4 h-4" />
                  Launch Match vs {activePreset.label} AI ({aiElo} ELO)
                </button>
              </div>
            )}

            {/* C. LOCAL 2-PLAYER (PASS & PLAY) */}
            {selectedTab === 'local' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      White Player Name
                    </label>
                    <input
                      type="text"
                      value={localWhite}
                      onChange={(e) => interceptSecretInput(e.target.value, setLocalWhite)}
                      maxLength={22}
                      className="w-full rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      Black Player Name
                    </label>
                    <input
                      type="text"
                      value={localBlack}
                      onChange={(e) => setLocalBlack(e.target.value)}
                      maxLength={22}
                      className="w-full rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-400 mb-2">
                    Time Control
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {TIME_CONTROLS.map((tc) => (
                      <button
                        key={tc.key}
                        type="button"
                        onClick={() => setLocalTime(tc.key)}
                        className={`py-2 px-2 rounded-xl border text-center transition-all ${
                          localTime === tc.key
                            ? 'bg-amber-400/15 border-amber-400 text-amber-200'
                            : 'bg-black/30 border-white/[0.08] text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="text-xs font-bold tabular-nums">{tc.category}</div>
                        <div className="text-[10px] text-slate-400">{tc.label.split(' ')[0]}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-2xl bg-black/30 border border-white/[0.08]">
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Auto-Flip Board After Every Move
                    </div>
                    <div className="text-xs text-slate-400">
                      Rotates perspective automatically for tabletop Pass & Play
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLocalAutoFlip((v) => !v)}
                    className={`w-12 h-7 rounded-full p-1 transition-colors ${
                      localAutoFlip ? 'bg-amber-400' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                        localAutoFlip ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onStartLocalMatch(
                      localWhite.trim() || 'White',
                      localBlack.trim() || 'Black',
                      localTime,
                      localAutoFlip
                    )
                  }
                  className="w-full py-3.5 px-5 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-[0_10px_28px_rgba(245,158,11,0.28)] flex items-center justify-center gap-2 transition-all"
                >
                  Start Local 2-Player Match
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Column: Live HD Staunton & Board Theme Showcase (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-white/[0.035] backdrop-blur-xl border border-white/[0.08] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">HD Board Aesthetics</h3>
              </div>
              <span className="text-xs text-amber-300 font-medium">{currentTheme.name}</span>
            </div>

            {/* Interactive 4x2 Mini HD Preview Board with Real Custom Staunton SVGs */}
            <div
              className={`rounded-2xl p-2.5 bg-[#0C1017] border ${currentTheme.boardBorder} shadow-2xl mb-5`}
            >
              <div className="grid grid-cols-4 grid-rows-2 rounded-xl overflow-hidden aspect-[2/1]">
                {(
                  [
                    { type: 'k', color: 'b' },
                    { type: 'q', color: 'b' },
                    { type: 'r', color: 'b' },
                    { type: 'n', color: 'b' },
                    { type: 'n', color: 'w' },
                    { type: 'b', color: 'w' },
                    { type: 'q', color: 'w' },
                    { type: 'k', color: 'w' },
                  ] as const
                ).map((item, idx) => {
                  const r = Math.floor(idx / 4);
                  const c = idx % 4;
                  const isLight = (r + c) % 2 === 0;
                  return (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: isLight
                          ? currentTheme.lightSquare
                          : currentTheme.darkSquare,
                      }}
                      className="flex items-center justify-center p-2"
                    >
                      <div className="w-4/5 h-4/5">
                        <ChessPieceSvg type={item.type} color={item.color} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4 Theme Selection Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
                const t = BOARD_THEMES[id];
                const active = themeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTheme(id)}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-white/[0.1] border-amber-400/70 shadow-[0_0_20px_rgba(245,158,11,0.15)]'
                        : 'bg-black/25 border-white/[0.07] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg border border-white/20 shrink-0 shadow-inner"
                      style={{
                        background: `conic-gradient(${t.lightSquare} 0deg 90deg, ${t.darkSquare} 90deg 180deg, ${t.lightSquare} 180deg 270deg, ${t.darkSquare} 270deg 360deg)`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{t.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{t.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feature Highlights Card */}
          <div className="rounded-3xl bg-white/[0.025] border border-white/[0.07] p-5 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-200">
                  Authoritative Server Validation & Millisecond Clocks
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  Every online move and clock tick is verified server-side via{' '}
                  <code className="text-slate-300">chess.js</code> with instant invite-link sync and
                  graceful reconnect protection.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-500">
        <span>AURELIA CHESS HD • Custom Staunton SVG & Web Audio Engine</span>
        <span className="tabular-nums">60fps Web Worker Engine</span>
      </footer>
    </div>
  );
};

