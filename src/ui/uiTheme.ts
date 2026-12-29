import React from 'react';

export const UI_FONT_DISPLAY = "'Barlow Condensed', 'Rubik', sans-serif";
export const UI_FONT_ARCADE = "'Rubik', 'Plus Jakarta Sans', sans-serif";
export const UI_FONT_BODY = "'Plus Jakarta Sans', 'Rubik', sans-serif";

export const INK = '#111318';
export const CREAM = '#FFFDF5';
export const TACTICAL_BG = '#141619';

// ============================================================
// 1. TACTICAL SHOOTER LANGUAGE (Sniper vs Runners — CS2 / Valorant)
// Zero glassmorphism blur, zero 999px SaaS pills, crisp solid matte ink.
// ============================================================

export const tacticalPlate: React.CSSProperties = {
  background: TACTICAL_BG,
  border: '1px solid rgba(255, 255, 255, 0.14)',
  boxShadow: '0 4px 0 rgba(0, 0, 0, 0.45)',
  clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
};

export const tacticalMenuBtn: React.CSSProperties = {
  width: 42,
  height: 42,
  background: TACTICAL_BG,
  border: '1px solid rgba(255, 255, 255, 0.2)',
  boxShadow: '0 3px 0 rgba(0, 0, 0, 0.5)',
  color: '#f8fafc',
  display: 'inline-flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1,
  cursor: 'pointer',
  pointerEvents: 'auto',
  padding: 0,
  fontFamily: UI_FONT_DISPLAY,
};

export const tacticalTextShadow = '0 2px 0 rgba(0, 0, 0, 0.9), 0 0 6px rgba(0, 0, 0, 0.55)';

export const tacticalModalCard: React.CSSProperties = {
  background: '#141619',
  border: '2px solid rgba(255, 255, 255, 0.16)',
  boxShadow: '0 12px 0 rgba(0, 0, 0, 0.55)',
  color: '#f8fafc',
};

export const tacticalBtnPrimary = (bg: string, color = '#111318'): React.CSSProperties => ({
  padding: '12px 22px',
  background: bg,
  border: `2px solid ${INK}`,
  boxShadow: `0 4px 0 ${INK}`,
  color,
  fontFamily: UI_FONT_DISPLAY,
  fontSize: 18,
  fontWeight: 900,
  letterSpacing: '0.08em',
  cursor: 'pointer',
});

export const tacticalBtnGhost: React.CSSProperties = {
  padding: '12px 20px',
  background: '#22262e',
  border: '2px solid rgba(255, 255, 255, 0.2)',
  boxShadow: `0 4px 0 ${INK}`,
  color: '#f8fafc',
  fontFamily: UI_FONT_DISPLAY,
  fontSize: 17,
  fontWeight: 800,
  letterSpacing: '0.08em',
  cursor: 'pointer',
};

// ============================================================
// 2. ARCADE PARTY LANGUAGE (Sumo & Color Drop — Fall Guys / Splatoon)
// 100% opaque comic stickers, thick 3px dark ink outlines, zero-blur hard shadows.
// ============================================================

export const arcadeSticker = (bg = CREAM, color = INK): React.CSSProperties => ({
  background: bg,
  color,
  border: `3px solid ${INK}`,
  borderRadius: 12,
  boxShadow: `0 4px 0 ${INK}`,
  transform: 'skewX(-5deg)',
});

export const arcadeMenuBtn: React.CSSProperties = {
  width: 44,
  height: 44,
  background: CREAM,
  color: INK,
  border: `3px solid ${INK}`,
  borderRadius: 12,
  boxShadow: `0 4px 0 ${INK}`,
  display: 'inline-flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  pointerEvents: 'auto',
  padding: 0,
  fontFamily: UI_FONT_ARCADE,
};

export const arcadePushBtn = (
  bg: string,
  size: number,
  color = '#ffffff',
  disabled = false
): React.CSSProperties => ({
  position: 'relative',
  width: size,
  height: size,
  borderRadius: '50%',
  background: disabled ? '#334155' : bg,
  border: `3px solid ${INK}`,
  boxShadow: disabled
    ? `0 2px 0 ${INK}`
    : `0 5px 0 ${INK}, inset 0 -6px 0 rgba(0, 0, 0, 0.26), inset 0 3px 0 rgba(255, 255, 255, 0.35)`,
  color: disabled ? '#94a3b8' : color,
  fontFamily: UI_FONT_ARCADE,
  fontWeight: 900,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: disabled ? 'not-allowed' : 'pointer',
  touchAction: 'none',
  padding: 0,
  opacity: disabled ? 0.72 : 1,
});

export const arcadeModalCard: React.CSSProperties = {
  background: CREAM,
  color: INK,
  border: `4px solid ${INK}`,
  borderRadius: 18,
  boxShadow: `0 8px 0 ${INK}`,
};

// Backwards-compatible aliases for modals/overlays that haven't been rewritten separately
export const glassPill: React.CSSProperties = tacticalPlate;
export const glassCard: React.CSSProperties = tacticalModalCard;
export const menuExitBtn: React.CSSProperties = tacticalMenuBtn;
export const modernPrimaryBtn = tacticalBtnPrimary;
export const modernGhostBtn: React.CSSProperties = tacticalBtnGhost;
export const keycapBadge: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1px 6px',
  background: '#232730',
  border: `1.5px solid ${INK}`,
  boxShadow: `0 2px 0 ${INK}`,
  fontSize: 10,
  fontWeight: 800,
  color: '#f8fafc',
};
export const telemetryLabel: React.CSSProperties = {
  fontSize: 9.5,
  fontWeight: 800,
  letterSpacing: '0.12em',
  color: 'rgba(226, 232, 240, 0.68)',
  lineHeight: 1,
};
