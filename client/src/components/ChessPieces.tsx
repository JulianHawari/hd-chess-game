import React, { useId } from 'react';
import { PieceColor, PieceSymbol } from '../types/chess';

interface ChessPieceProps {
  type: PieceSymbol;
  color: PieceColor;
  className?: string;
  withShadow?: boolean;
}

/**
 * Tournament-Grade Custom Staunton HD Vector SVGs
 * Crafted with multi-stop cylindrical gradients, specular rim highlights,
 * collar rings, and tactile drop shadows for crisp Retina/4K rendering.
 */
export const ChessPieceSvg: React.FC<ChessPieceProps> = React.memo(
  ({ type, color, className = 'w-full h-full', withShadow = true }) => {
    const uid = useId().replace(/:/g, '');
    const isWhite = color === 'w';

    const bodyGradId = `body-${uid}`;
    const accentGradId = `accent-${uid}`;
    const rimGradId = `rim-${uid}`;
    const orbGradId = `orb-${uid}`;
    const shadowFilterId = `shadow-${uid}`;

    const strokeColor = isWhite ? '#1E1B18' : '#06080C';
    const innerDetailStroke = isWhite ? 'rgba(62, 52, 40, 0.55)' : 'rgba(226, 232, 240, 0.44)';
    const specularRim = isWhite ? 'rgba(255, 255, 255, 0.92)' : 'rgba(203, 213, 225, 0.36)';
    const collarStroke = isWhite ? '#9E8D74' : '#64748B';

    return (
      <svg
        viewBox="0 0 100 100"
        className={`select-none pointer-events-none ${className}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {isWhite ? (
            <>
              <linearGradient id={bodyGradId} x1="18%" y1="12%" x2="86%" y2="88%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="28%" stopColor="#FAF6EE" />
                <stop offset="68%" stopColor="#E2D7C3" />
                <stop offset="100%" stopColor="#B8A990" />
              </linearGradient>
              <linearGradient id={accentGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFDF9" />
                <stop offset="45%" stopColor="#EDE3D2" />
                <stop offset="100%" stopColor="#A99980" />
              </linearGradient>
              <radialGradient id={orbGradId} cx="35%" cy="32%" r="65%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#EFE6D5" />
                <stop offset="100%" stopColor="#B2A187" />
              </radialGradient>
              <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#8C7B63" stopOpacity="0.4" />
              </linearGradient>
            </>
          ) : (
            <>
              <linearGradient id={bodyGradId} x1="16%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#525D70" />
                <stop offset="26%" stopColor="#2D3544" />
                <stop offset="65%" stopColor="#171C26" />
                <stop offset="100%" stopColor="#090C12" />
              </linearGradient>
              <linearGradient id={accentGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#647289" />
                <stop offset="45%" stopColor="#2A3240" />
                <stop offset="100%" stopColor="#0B0E15" />
              </linearGradient>
              <radialGradient id={orbGradId} cx="34%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#7A88A1" />
                <stop offset="45%" stopColor="#2B3342" />
                <stop offset="100%" stopColor="#0B0E14" />
              </radialGradient>
              <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.65" />
                <stop offset="55%" stopColor="#94A3B8" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0.5" />
              </linearGradient>
            </>
          )}

          {withShadow && (
            <filter id={shadowFilterId} x="-18%" y="-14%" width="136%" height="136%">
              <feDropShadow dx="0" dy="3.2" stdDeviation="2.6" floodColor="#000000" floodOpacity="0.52" />
            </filter>
          )}
        </defs>

        <g filter={withShadow ? `url(#${shadowFilterId})` : undefined}>
          {/* Ground Contact Elliptical Ambient Shadow */}
          <ellipse cx="50" cy="89.5" rx="31" ry="4.2" fill="rgba(0,0,0,0.28)" />

          {type === 'p' && (
            <g strokeLinejoin="round" strokeLinecap="round">
              {/* Base Pedestal */}
              <path
                d="M 24 87 C 24 82.5, 29 80, 50 80 C 71 80, 76 82.5, 76 87 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <path
                d="M 28 80 C 28 75.5, 34 73.5, 50 73.5 C 66 73.5, 72 75.5, 72 80 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              {/* Concave Tapered Stem */}
              <path
                d="M 34 73.5 C 39 63, 42 53, 43 44.5 L 57 44.5 C 58 53, 61 63, 66 73.5 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.3"
              />
              {/* Specular Stem Highlight */}
              <path
                d="M 38.5 71 C 42 62, 44.2 53, 45 46"
                fill="none"
                stroke={specularRim}
                strokeWidth="2"
              />
              {/* Collar Ring */}
              <ellipse
                cx="50"
                cy="44"
                rx="11.5"
                ry="3.4"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.1"
              />
              {/* Spherical Finial Head */}
              <circle
                cx="50"
                cy="29.5"
                r="13.2"
                fill={`url(#${orbGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              {/* Specular Highlight Arc on Head */}
              <path
                d="M 42 23.5 A 9.5 9.5 0 0 1 52 19.8"
                fill="none"
                stroke={specularRim}
                strokeWidth="2.2"
              />
              <line x1="27" y1="84.2" x2="73" y2="84.2" stroke={collarStroke} strokeWidth="1.1" opacity="0.7" />
            </g>
          )}

          {type === 'r' && (
            <g strokeLinejoin="round" strokeLinecap="round">
              {/* Fortress Base */}
              <path
                d="M 21 87.5 C 21 82.5, 27 80, 50 80 C 73 80, 79 82.5, 79 87.5 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <path
                d="M 26 80 C 26 75, 32 73, 50 73 C 68 73, 74 75, 74 80 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              {/* Tower Column */}
              <path
                d="M 31 73 L 35 37 L 65 37 L 69 73 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              {/* Fluted Vertical Highlights */}
              <line x1="38.5" y1="70" x2="40.8" y2="40" stroke={specularRim} strokeWidth="2.2" />
              <line x1="50" y1="70" x2="50" y2="40" stroke={innerDetailStroke} strokeWidth="1.3" />
              {/* Upper Neck Molding */}
              <path
                d="M 29 37 L 71 37 L 67 31.5 L 33 31.5 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              {/* Crenelated Battlements */}
              <path
                d="M 27 31.5 L 27 17.5 L 37.5 17.5 L 37.5 23.5 L 44.5 23.5 L 44.5 17.5 L 55.5 17.5 L 55.5 23.5 L 62.5 23.5 L 62.5 17.5 L 73 17.5 L 73 31.5 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <line x1="30" y1="20.5" x2="35" y2="20.5" stroke={specularRim} strokeWidth="1.8" />
              <line x1="47" y1="20.5" x2="53" y2="20.5" stroke={specularRim} strokeWidth="1.8" />
              <line x1="25" y1="84.5" x2="75" y2="84.5" stroke={collarStroke} strokeWidth="1.1" opacity="0.7" />
            </g>
          )}

          {type === 'n' && (
            <g strokeLinejoin="round" strokeLinecap="round">
              {/* Base Pedestal */}
              <path
                d="M 22 87.5 C 22 82.5, 28 80, 50 80 C 72 80, 78 82.5, 78 87.5 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <path
                d="M 27 80 C 27 75.5, 33 73, 50 73 C 67 73, 73 75.5, 73 80 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              {/* Carved Staunton Horse Head & Neck */}
              <path
                d="M 31 73
                   C 31 58, 37 49, 43 43
                   C 39 43.5, 33 46.5, 27.5 45.5
                   C 23.5 44.8, 21.5 40.5, 24 36.5
                   C 27 31.5, 34 26.5, 39.5 22.5
                   L 38 14
                   L 46.5 19
                   L 52 13.5
                   L 55.5 20
                   C 67.5 23.5, 74.5 36.5, 73.5 52.5
                   C 73 61.5, 70.5 68, 69 73
                   Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              {/* Sculpted Mane Ridge */}
              <path
                d="M 54.5 22.5 C 63.5 27, 68.5 38.5, 67.8 53.5 C 67.4 60.5, 65.8 66.5, 64.5 71"
                fill="none"
                stroke={innerDetailStroke}
                strokeWidth="2"
              />
              {/* Specular Cheek & Neck Highlight */}
              <path
                d="M 27 38.5 C 31 33, 38 27.5, 43.5 24"
                fill="none"
                stroke={specularRim}
                strokeWidth="2.1"
              />
              <path
                d="M 36.5 70 C 37.5 59, 42 50, 48.5 43.5"
                fill="none"
                stroke={specularRim}
                strokeWidth="2"
              />
              {/* Jawline Cut & Mouth */}
              <path
                d="M 26.5 42.5 L 34 40"
                fill="none"
                stroke={strokeColor}
                strokeWidth="1.9"
              />
              {/* Eye & Nostril */}
              <ellipse
                cx="39.5"
                cy="29.5"
                rx="2.3"
                ry="1.7"
                transform="rotate(-18 39.5 29.5)"
                fill={isWhite ? '#1E1B18' : '#E2E8F0'}
              />
              <circle cx="27.8" cy="39" r="1.3" fill={isWhite ? '#1E1B18' : '#CBD5E1'} />
              <line x1="25" y1="84.5" x2="75" y2="84.5" stroke={collarStroke} strokeWidth="1.1" opacity="0.7" />
            </g>
          )}

          {type === 'b' && (
            <g strokeLinejoin="round" strokeLinecap="round">
              {/* Base Pedestal */}
              <path
                d="M 22 87.5 C 22 82.5, 28 80, 50 80 C 72 80, 78 82.5, 78 87.5 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <path
                d="M 27 80 C 27 75.5, 33 73, 50 73 C 67 73, 73 75.5, 73 80 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              {/* Lower Stem */}
              <path
                d="M 34 73 C 38.5 64, 41 56, 41.5 50 L 58.5 50 C 59 56, 61.5 64, 66 73 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.3"
              />
              {/* Collar Ring */}
              <ellipse
                cx="50"
                cy="49.5"
                rx="12.5"
                ry="3.4"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.1"
              />
              {/* Mitre Head with Liturgical Cleft */}
              <path
                d="M 38.5 47.5
                   C 33 38.5, 35.5 25.5, 50 17.5
                   C 64.5 25.5, 67 38.5, 61.5 47.5
                   Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              {/* Classic Staunton Diagonal Mitre Slot */}
              <path
                d="M 55.5 24.5 L 45.5 35.5"
                stroke={strokeColor}
                strokeWidth="2.8"
              />
              <path
                d="M 56.5 25.5 L 46.5 36.5"
                stroke={specularRim}
                strokeWidth="1.2"
              />
              {/* Specular Left Mitre Sheen */}
              <path
                d="M 40 43 C 37.5 36, 39.5 27.5, 47.5 21.5"
                fill="none"
                stroke={specularRim}
                strokeWidth="2.1"
              />
              {/* Top Finial Orb */}
              <circle
                cx="50"
                cy="13.5"
                r="4.4"
                fill={`url(#${orbGradId})`}
                stroke={strokeColor}
                strokeWidth="2.1"
              />
              <line x1="25" y1="84.5" x2="75" y2="84.5" stroke={collarStroke} strokeWidth="1.1" opacity="0.7" />
            </g>
          )}

          {type === 'q' && (
            <g strokeLinejoin="round" strokeLinecap="round">
              {/* Imperial Base */}
              <path
                d="M 20 88 C 20 83, 27 80.5, 50 80.5 C 73 80.5, 80 83, 80 88 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <path
                d="M 25 80.5 C 25 75.5, 32 73, 50 73 C 68 73, 75 75.5, 75 80.5 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              {/* Lower Chalice Column */}
              <path
                d="M 32 73 C 37 62, 39.5 54, 40 48 L 60 48 C 60.5 54, 63 62, 68 73 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.3"
              />
              {/* Double Collar Molding */}
              <ellipse
                cx="50"
                cy="47.5"
                rx="13.5"
                ry="3.4"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.1"
              />
              {/* 5-Spired Imperial Coronet */}
              <path
                d="M 36.5 45.5
                   L 22.5 24.5
                   L 36.5 34.5
                   L 36.5 19.5
                   L 45.5 32.5
                   L 50 16.5
                   L 54.5 32.5
                   L 63.5 19.5
                   L 63.5 34.5
                   L 77.5 24.5
                   L 63.5 45.5
                   Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.3"
              />
              {/* Crown Ribs & Specular Sheen */}
              <line x1="41" y1="44" x2="37" y2="23" stroke={specularRim} strokeWidth="1.6" />
              <line x1="50" y1="44" x2="50" y2="20" stroke={innerDetailStroke} strokeWidth="1.4" />
              <line x1="59" y1="44" x2="63" y2="23" stroke={innerDetailStroke} strokeWidth="1.4" />
              {/* 5 Coronet Pearls */}
              {[
                { cx: 21.5, cy: 22.5, r: 3.3 },
                { cx: 36.2, cy: 17.5, r: 3.5 },
                { cx: 50, cy: 14.2, r: 3.9 },
                { cx: 63.8, cy: 17.5, r: 3.5 },
                { cx: 78.5, cy: 22.5, r: 3.3 },
              ].map((orb, idx) => (
                <circle
                  key={idx}
                  cx={orb.cx}
                  cy={orb.cy}
                  r={orb.r}
                  fill={`url(#${orbGradId})`}
                  stroke={strokeColor}
                  strokeWidth="2"
                />
              ))}
              <line x1="24" y1="84.8" x2="76" y2="84.8" stroke={collarStroke} strokeWidth="1.1" opacity="0.7" />
            </g>
          )}

          {type === 'k' && (
            <g strokeLinejoin="round" strokeLinecap="round">
              {/* Sovereign Summit Cross Potent */}
              <path
                d="M 47.2 8.5 L 52.8 8.5 L 52.8 13.2 L 57.5 13.2 L 57.5 18.5 L 52.8 18.5 L 52.8 23.5 L 47.2 23.5 L 47.2 18.5 L 42.5 18.5 L 42.5 13.2 L 47.2 13.2 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.1"
              />
              {/* Finial Orb Beneath Cross */}
              <ellipse
                cx="50"
                cy="25"
                rx="6"
                ry="3"
                fill={`url(#${orbGradId})`}
                stroke={strokeColor}
                strokeWidth="2"
              />
              {/* Arched Sovereign Crown */}
              <path
                d="M 35.5 46.5
                   C 26.5 36.5, 29.5 26.5, 42 26.5
                   C 46 26.5, 48.5 28.5, 50 30.5
                   C 51.5 28.5, 54 26.5, 58 26.5
                   C 70.5 26.5, 73.5 36.5, 64.5 46.5
                   Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              {/* Crown Center Seam & Specular Highlight */}
              <line x1="50" y1="30.5" x2="50" y2="45.5" stroke={innerDetailStroke} strokeWidth="1.8" />
              <path
                d="M 36.5 42.5 C 32 36, 34 29.5, 42 29"
                fill="none"
                stroke={specularRim}
                strokeWidth="2.1"
              />
              {/* Double Sovereign Collar Rings */}
              <ellipse
                cx="50"
                cy="47.2"
                rx="15"
                ry="3.5"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.1"
              />
              <ellipse
                cx="50"
                cy="51.2"
                rx="13.2"
                ry="3"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2"
              />
              {/* Stately Column */}
              <path
                d="M 32 73 C 36.5 63.5, 38.5 57, 39 52.5 L 61 52.5 C 61.5 57, 63.5 63.5, 68 73 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.3"
              />
              <path
                d="M 36.8 70.5 C 39.5 63.5, 41 58, 41.5 54"
                fill="none"
                stroke={specularRim}
                strokeWidth="2"
              />
              {/* Broad Weighted Base */}
              <path
                d="M 25 80.5 C 25 75.5, 32 73, 50 73 C 68 73, 75 75.5, 75 80.5 Z"
                fill={`url(#${bodyGradId})`}
                stroke={strokeColor}
                strokeWidth="2.2"
              />
              <path
                d="M 19.5 88 C 19.5 83, 27 80.5, 50 80.5 C 73 80.5, 80.5 83, 80.5 88 Z"
                fill={`url(#${accentGradId})`}
                stroke={strokeColor}
                strokeWidth="2.4"
              />
              <line x1="23.5" y1="84.8" x2="76.5" y2="84.8" stroke={collarStroke} strokeWidth="1.1" opacity="0.7" />
            </g>
          )}
        </g>
      </svg>
    );
  }
);

ChessPieceSvg.displayName = 'ChessPieceSvg';

