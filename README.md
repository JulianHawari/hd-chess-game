# AURELIA CHESS HD — Luxury Real-Time & AI Web Chess Platform

A production-grade, High-Definition (HD) Web Chess Platform featuring **Real-Time Online Multiplayer**, **Adjustable Grandmaster Web Worker AI (ELO 400–2200)**, and **Local 2-Player Pass & Play**, wrapped in a dark obsidian glassmorphic UI with custom tournament Staunton vector SVGs and procedural Web Audio API sound synthesis.

## Quick Start

```bash
cd hd-chess-platform
npm run dev
```

- **Frontend (Vite + React 18 + TypeScript + Tailwind CSS):** `http://localhost:5173` (or open your LAN URL e.g. `http://172.20.10.2:5173` directly on any smartphone on the same Wi-Fi/Hotspot!)
- **Backend (Node.js + Express + Socket.io + chess.js):** `http://localhost:3001`

## Key Features
- **Custom Tournament Staunton Vector SVGs (`client/src/components/ChessPieces.tsx`):** Multi-stop cylindrical gradients, specular rim highlights, and realistic drop shadows.
- **4 Instant HD Board Themes:** *Obsidian Carbon*, *Royal Walnut*, *Tournament Emerald*, and *Imperial Marble*.
- **Authoritative Online Multiplayer (`server/src/index.ts`):** 6-character Room Codes (`CH-XXXX`), 1-click `?room=` invite links, server-validated moves via `chess.js`, millisecond-accurate synced chess clocks, reconnect protection, Draw Offer, Rematch, and Quick Chat & Emotes.
- **60fps Dedicated Web Worker AI (`client/src/workers/ai.worker.ts`):** Minimax with Alpha-Beta Pruning, Quiescence Search, MVV-LVA Move Ordering, Piece-Square Tables (PST), and Opening Book (*Italian Game, Ruy Lopez, Sicilian Defense, French Defense, Queen's Gambit*).
- **Procedural Web Audio Synthesizer (`client/src/utils/soundEngine.ts`):** Zero external audio files — native Web Audio API synthesis for moves, captures, castling, check chimes, `<10s` clock ticks, and game-over chords.

