import React, { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { useGameStore } from '../store/gameStore';
import { UI_FONT_DISPLAY } from './uiTheme';

/**
 * Match-Start ONLY Loading Overlay:
 * - NEVER appears during Main Menu tab/map browsing!
 * - Appears ONLY when actually launching into a match (phase !== 'menu' && phase !== 'lobby')
 *   while assets finish loading or the match initializes.
 */
export const LoadingOverlay: React.FC = () => {
  const { active, progress } = useProgress();
  const phase = useGameStore((s) => s.phase);
  const matchId = useGameStore((s) => s.matchId);
  const partyMode = useGameStore((s) => s.partyMode);

  const [startingMatch, setStartingMatch] = useState(false);
  const prevMatchIdRef = useRef(matchId);

  useEffect(() => {
    if (matchId !== prevMatchIdRef.current && matchId > 0) {
      prevMatchIdRef.current = matchId;
      setStartingMatch(true);
      const timer = window.setTimeout(() => setStartingMatch(false), 460);
      return () => window.clearTimeout(timer);
    }
  }, [matchId]);

  // Strictly NEVER show in Main Menu, Lobby, OR during active gameplay (prevents mid-match dark flash blinks!)
  if (phase !== 'intro') return null;

  const show = active || startingMatch;
  if (!show) return null;

  const pct = active ? Math.max(10, Math.min(99, Math.round(progress))) : 100;
  const modeTitle =
    partyMode === 'sumo'
      ? 'DEV MASA SUMOSU'
      : partyMode === 'colorDrop'
      ? 'RENK & SEMBOL DÜŞÜŞÜ'
      : partyMode === 'crown'
      ? 'TAÇ KAPMACA'
      : 'SNIPER VS RUNNERS';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(8, 12, 20, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        color: '#f8fafc',
        pointerEvents: 'auto',
      }}
    >
      <div
        style={{
          fontFamily: UI_FONT_DISPLAY,
          fontSize: 28,
          fontWeight: 900,
          letterSpacing: '0.12em',
          color: '#facc15',
        }}
      >
        {modeTitle}
      </div>

      <div
        style={{
          width: 'min(280px, 70vw)',
          height: 8,
          borderRadius: 999,
          background: 'rgba(255,255,255,0.14)',
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.22)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: 'linear-gradient(90deg, #38bdf8 0%, #facc15 100%)',
            transition: 'width 0.16s ease-out',
          }}
        />
      </div>

      <div
        style={{
          fontFamily: UI_FONT_DISPLAY,
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: '0.18em',
          color: '#cbd5e1',
        }}
      >
        {active ? `MAÇ YÜKLENİYOR · %${pct}` : 'ARENA HAZIRLANIYOR...'}
      </div>
    </div>
  );
};
