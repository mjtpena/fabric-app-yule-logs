import { useMemo } from 'react';
import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import type { ScoredAccount } from '../domain/scorecard';

export type LogLens = 'score' | 'arrRisk' | 'renewal' | 'utilisation' | 'segment';

interface Props {
  scored: ScoredAccount[];
  lens: LogLens;
  focusedId: string | null;
  onSelect: (id: string) => void;
  managerFilter: string | null;
}

interface PlacedLog {
  item: ScoredAccount;
  x: number;
  y: number;
  r: number;
}

/** Deterministic hex-style packing of variable-radius logs inside the woodshed frame. */
function packLogs(items: ScoredAccount[]): PlacedLog[] {
  const maxArr = Math.max(1, ...items.map((i) => i.account.arr));
  const sorted = [...items].sort((a, b) => b.account.arr - a.account.arr);
  const placed: PlacedLog[] = [];

  const minX = 64;
  const maxX = 656;
  const floorY = 472;

  for (const item of sorted) {
    const r = 16 + Math.sqrt(item.account.arr / maxArr) * 20;
    let bestX = (minX + maxX) / 2;
    let bestY = floorY - r;
    let bestScore = Infinity;

    // Candidate x positions across the woodshed floor
    for (let x = minX + r; x <= maxX - r; x += 14) {
      let y = floorY - r;
      for (const p of placed) {
        const dx = x - p.x;
        const minDist = r + p.r + 3;
        if (Math.abs(dx) < minDist) {
          const dy = Math.sqrt(minDist * minDist - dx * dx);
          y = Math.min(y, p.y - dy);
        }
      }
      // Prefer lower y (gravity) and slight centering
      const centerPenalty = Math.abs(x - 360) * 0.06;
      const score = -y + centerPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestX = x;
        bestY = y;
      }
    }
    placed.push({ item, x: bestX, y: bestY, r });
  }
  return placed;
}

function logWoodTone(item: ScoredAccount, lens: LogLens, isDark: boolean): {
  bark: string;
  outer: string;
  core: string;
  ring: string;
} {
  if (lens === 'segment') {
    const seg = item.account.segment;
    if (seg === 'enterprise') {
      return { bark: '#4a2e1b', outer: isDark ? '#c48a4a' : '#d6a164', core: '#e6c394', ring: '#7a4f28' };
    }
    if (seg === 'mid') {
      return { bark: '#4e3828', outer: isDark ? '#a87d56' : '#c29972', core: '#dcc0a0', ring: '#6e5038' };
    }
    return { bark: '#3d332c', outer: isDark ? '#8a7460' : '#a89480', core: '#cbbba9', ring: '#5c4c3f' };
  }

  let risk = 0; // 0 = healthy warm honey wood, 1 = deep heart-rot umber
  if (lens === 'score') {
    risk = item.band === 'healthy' ? 0 : item.band === 'monitor' ? 0.5 : 1;
  } else if (lens === 'arrRisk') {
    risk = item.band === 'intervene' ? 1 : item.band === 'monitor' ? 0.45 : 0.05;
  } else if (lens === 'renewal') {
    risk = item.daysToRenewal <= 30 ? 1 : item.daysToRenewal <= 60 ? 0.55 : 0.1;
  } else if (lens === 'utilisation') {
    risk = item.features.utilisation < 0.45 ? 1 : item.features.utilisation < 0.65 ? 0.5 : 0.05;
  }

  if (risk >= 0.8) {
    return {
      bark: isDark ? '#3b1e16' : '#4a251b',
      outer: isDark ? '#8f4730' : '#a8593e',
      core: isDark ? '#5c2a1d' : '#7a3a28',
      ring: isDark ? '#3a1a12' : '#4f2418',
    };
  }
  if (risk >= 0.4) {
    return {
      bark: isDark ? '#4a3320' : '#5c3f26',
      outer: isDark ? '#b57b42' : '#cc9254',
      core: isDark ? '#8f5d2d' : '#b57f47',
      ring: isDark ? '#5e3d1e' : '#784e26',
    };
  }
  return {
    bark: isDark ? '#4f3924' : '#63482e',
    outer: isDark ? '#cfa165' : '#e0b77e',
    core: isDark ? '#e6c99a' : '#f2dcb4',
    ring: isDark ? '#8c6538' : '#a67b48',
  };
}

export function LogPileStage({ scored, lens, focusedId, onSelect, managerFilter }: Props) {
  const theme = useThemeColors();
  const reducedMotion = useReducedMotion();
  const isDark = theme.dark;

  const placed = useMemo(() => packLogs(scored), [scored]);

  const shedBg = isDark ? '#171310' : '#ebe3d7';
  const beamColor = isDark ? '#2a2018' : '#6e523a';
  const beamStroke = isDark ? '#3d2f23' : '#4f3a27';
  const snowColor = isDark ? '#cfd8e3' : '#f7fafc';

  return (
    <div className="relative flex h-full w-full items-center justify-center px-3 pb-16 pt-12 md:w-[calc(100%-var(--side-w,0px))]">
      <svg
        viewBox="0 0 720 530"
        className="h-full max-h-[620px] w-full max-w-[760px] select-none"
        role="img"
        aria-label={`Yule log renewal pile showing ${scored.length} subscription accounts`}
        data-testid="log-pile-svg"
      >
        <defs>
          <linearGradient id="yl-sidelight" x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor={isDark ? '#e89d48' : '#fff0cf'} stopOpacity={isDark ? 0.22 : 0.45} />
            <stop offset="60%" stopColor={shedBg} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="yl-snow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={snowColor} stopOpacity={isDark ? 0.72 : 0.95} />
            <stop offset="100%" stopColor={isDark ? '#8a99ad' : '#dce5f0'} stopOpacity={isDark ? 0.45 : 0.8} />
          </linearGradient>
        </defs>

        {/* Woodshed interior backdrop & warm side light */}
        <rect x="28" y="24" width="664" height="464" rx="14" fill={shedBg} stroke={beamStroke} strokeWidth="3" />
        <rect x="28" y="24" width="664" height="464" rx="14" fill="url(#yl-sidelight)" />

        {/* Timber woodshed eaves & posts */}
        <path d="M 16 32 L 360 8 L 704 32 L 704 46 L 360 22 L 16 46 Z" fill={beamColor} stroke={beamStroke} strokeWidth="2" />
        <rect x="28" y="34" width="16" height="454" fill={beamColor} />
        <rect x="676" y="34" width="16" height="454" fill={beamColor} />

        {/* Snow drift at the woodshed doorway threshold */}
        <path
          d="M 18 492 Q 150 474 280 488 T 560 482 Q 645 478 702 492 L 702 522 L 18 522 Z"
          fill="url(#yl-snow)"
        />

        {/* Cut log ends */}
        {placed.map(({ item, x, y, r }) => {
          const tones = logWoodTone(item, lens, isDark);
          const isFocused = focusedId === item.account.id;
          const dimmed = managerFilter !== null && item.account.managerName !== managerFilter;
          const ringCount = Math.min(6, Math.max(3, Math.round(r / 5)));

          return (
            <g
              key={item.account.id}
              transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
              onClick={() => onSelect(item.account.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.account.id);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${item.account.name}, score ${Math.round(item.totalScore)}, ${item.band}`}
              data-testid={`log-${item.account.id}`}
              data-score={Math.round(item.totalScore)}
              className="cursor-pointer outline-none"
              opacity={dimmed ? 0.22 : 1}
              style={{ transition: reducedMotion ? undefined : 'opacity 200ms ease' }}
            >
              {/* Outer bark */}
              <circle
                r={r}
                fill={tones.bark}
                stroke={isFocused ? (isDark ? '#fff3d1' : '#1b1410') : tones.bark}
                strokeWidth={isFocused ? 3 : 1}
              />
              {/* Cut wood face */}
              <circle r={r - 2.6} fill={tones.outer} />
              {/* Paler early-wood core */}
              <circle r={(r - 2.6) * 0.42} fill={tones.core} opacity="0.65" />

              {/* Concentric usage growth rings */}
              {Array.from({ length: ringCount }, (_, idx) => {
                const frac = (idx + 1) / (ringCount + 1);
                return (
                  <circle
                    key={idx}
                    r={(r - 3) * frac}
                    fill="none"
                    stroke={tones.ring}
                    strokeWidth="0.9"
                    opacity={0.42 + frac * 0.3}
                  />
                );
              })}

              {/* Heart-rot radial cracks: one per reason code */}
              {item.reasons.map((reason, rIdx) => {
                const angle = (rIdx === 0 ? -38 : 132) * (Math.PI / 180);
                const len = Math.min(r - 3.5, Math.max(5, (r - 3) * Math.min(1, reason.shortfall / 28 + 0.35)));
                const x2 = Math.cos(angle) * len;
                const y2 = Math.sin(angle) * len;
                return (
                  <line
                    key={reason.key}
                    x1={0}
                    y1={0}
                    x2={x2.toFixed(1)}
                    y2={y2.toFixed(1)}
                    stroke={isDark ? '#1a0c08' : '#2b120b'}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Chalk mark for accounts renewing within 30 days */}
              {item.renewingSoon && (
                <line
                  x1={(-r * 0.42).toFixed(1)}
                  y1={(-r * 0.38).toFixed(1)}
                  x2={(r * 0.38).toFixed(1)}
                  y2={(r * 0.34).toFixed(1)}
                  stroke="#f8fafc"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.92"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
