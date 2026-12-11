import { AIDifficultyPreset, BoardThemeId, TimeControlKey } from '../types/chess';

export interface BoardThemeConfig {
  id: BoardThemeId;
  name: string;
  subtitle: string;
  lightSquare: string;
  darkSquare: string;
  lightCoord: string;
  darkCoord: string;
  lastMoveLight: string;
  lastMoveDark: string;
  selectedSquare: string;
  boardBorder: string;
  ambientGlow: string;
  accentHex: string;
  textureType: 'carbon' | 'wood' | 'satin' | 'marble';
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeConfig> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Carbon',
    subtitle: 'Matte charcoal & slate with metallic trim',
    lightSquare: '#343F51',
    darkSquare: '#1A212D',
    lightCoord: '#94A3B8',
    darkCoord: '#64748B',
    lastMoveLight: 'rgba(245, 158, 11, 0.34)',
    lastMoveDark: 'rgba(245, 158, 11, 0.28)',
    selectedSquare: 'rgba(56, 189, 248, 0.35)',
    boardBorder: 'border-slate-700/70',
    ambientGlow: 'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.13), rgba(245, 158, 11, 0.06) 45%, transparent 72%)',
    accentHex: '#38BDF8',
    textureType: 'carbon',
  },
  walnut: {
    id: 'walnut',
    name: 'Royal Walnut',
    subtitle: 'Rich dark walnut & warm heirloom ivory',
    lightSquare: '#DFC7A7',
    darkSquare: '#6C4327',
    lightCoord: '#6C4327',
    darkCoord: '#DFC7A7',
    lastMoveLight: 'rgba(234, 179, 8, 0.45)',
    lastMoveDark: 'rgba(234, 179, 8, 0.38)',
    selectedSquare: 'rgba(245, 158, 11, 0.48)',
    boardBorder: 'border-amber-900/60',
    ambientGlow: 'radial-gradient(circle at 50% 50%, rgba(217, 119, 6, 0.16), rgba(120, 53, 15, 0.08) 48%, transparent 72%)',
    accentHex: '#F59E0B',
    textureType: 'wood',
  },
  emerald: {
    id: 'emerald',
    name: 'Tournament Emerald',
    subtitle: 'Classic championship green & cream',
    lightSquare: '#EAEBD0',
    darkSquare: '#457254',
    lightCoord: '#3B6348',
    darkCoord: '#EAEBD0',
    lastMoveLight: 'rgba(250, 204, 21, 0.50)',
    lastMoveDark: 'rgba(250, 204, 21, 0.38)',
    selectedSquare: 'rgba(16, 185, 129, 0.42)',
    boardBorder: 'border-emerald-900/60',
    ambientGlow: 'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.16), rgba(6, 95, 70, 0.08) 48%, transparent 72%)',
    accentHex: '#10B981',
    textureType: 'satin',
  },
  marble: {
    id: 'marble',
    name: 'Imperial Marble',
    subtitle: 'Deep veined nero marble & alabaster',
    lightSquare: '#DCE3EC',
    darkSquare: '#2B394A',
    lightCoord: '#2B394A',
    darkCoord: '#CBD5E1',
    lastMoveLight: 'rgba(99, 102, 241, 0.36)',
    lastMoveDark: 'rgba(129, 140, 248, 0.36)',
    selectedSquare: 'rgba(139, 92, 246, 0.40)',
    boardBorder: 'border-indigo-900/50',
    ambientGlow: 'radial-gradient(circle at 50% 50%, rgba(129, 140, 248, 0.16), rgba(56, 189, 248, 0.07) 48%, transparent 72%)',
    accentHex: '#818CF8',
    textureType: 'marble',
  },
};

export const TIME_CONTROLS: {
  key: TimeControlKey;
  label: string;
  category: string;
  minutes: number | null;
  initialMs: number | null;
}[] = [
  { key: 'bullet_1', label: 'Bullet 1m', category: '1+0', minutes: 1, initialMs: 60_000 },
  { key: 'blitz_3', label: 'Blitz 3m', category: '3+0', minutes: 3, initialMs: 180_000 },
  { key: 'blitz_5', label: 'Blitz 5m', category: '5+0', minutes: 5, initialMs: 300_000 },
  { key: 'rapid_10', label: 'Rapid 10m', category: '10+0', minutes: 10, initialMs: 600_000 },
  { key: 'unlimited', label: 'Unlimited', category: '∞', minutes: null, initialMs: null },
];

export const AI_PRESETS: AIDifficultyPreset[] = [
  { id: 'beginner', label: 'Beginner', elo: 400, level: 1, tagline: 'Relaxed pace, forgiving tactical play' },
  { id: 'casual', label: 'Casual', elo: 800, level: 3, tagline: 'Develops pieces & spots basic captures' },
  { id: 'club', label: 'Club', elo: 1200, level: 5, tagline: 'Solid positional structure & opening book' },
  { id: 'expert', label: 'Expert', elo: 1600, level: 7, tagline: 'Sharp tactical combinations &forks' },
  { id: 'master', label: 'Master', elo: 2000, level: 9, tagline: 'Deep calculation with quiescence precision' },
  { id: 'grandmaster', label: 'Grandmaster', elo: 2200, level: 10, tagline: 'Full depth Alpha-Beta + tournament theory' },
];

export function levelToElo(level: number): number {
  const clamped = Math.max(1, Math.min(10, Math.round(level)));
  return 400 + (clamped - 1) * 200;
}

export function eloToLevel(elo: number): number {
  return Math.max(1, Math.min(10, Math.round((elo - 400) / 200) + 1));
}

export const QUICK_CHAT_PHRASES = [
  'Good luck!',
  'Nice move!',
  'Well played!',
  'Thanks!',
  'Oops!',
  'Rematch?',
];

export const QUICK_EMOTES = ['🤝', '👏', '🔥', '🤔', '😮', '👑'];

