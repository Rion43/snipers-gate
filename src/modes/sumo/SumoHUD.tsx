import React, { useEffect, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { useSumoStore } from './sumoStore';
import { sumoInputs } from './SumoScene';
import { audioManager } from '../../audio/AudioManager';
import { socketClient } from '../../net/socketClient';
import {
  arcadeMenuBtn,
  arcadeModalCard,
  arcadePushBtn,
  arcadeSticker,
  CREAM,
  INK,
  UI_FONT_ARCADE,
  UI_FONT_DISPLAY,
} from '../../ui/uiTheme';

export const SumoHUD: React.FC = () => {
  const partyMode = useGameStore((s) => s.partyMode);
  const phase = useGameStore((s) => s.phase);
  const totalRounds = useGameStore((s) => s.totalRounds);
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const inputMode = useGameStore((s) => s.inputMode);

  const round = useSumoStore((s) => s.round);
  const intactTiles = useSumoStore((s) => s.intactTiles);
  const totalTiles = useSumoStore((s) => s.totalTiles);
  const shakingTiles = useSumoStore((s) => s.shakingTiles);
  const fighters = useSumoStore((s) => s.fighters);
  const localAbility = useSumoStore((s) => s.localAbility);
  const abilityCooldown = useSumoStore((s) => s.abilityCooldown);
  const punchCooldown = useSumoStore((s) => s.punchCooldown);
  const dashCooldown = useSumoStore((s) => s.dashCooldown);
  const banner = useSumoStore((s) => s.banner);
  const roundCountdownUntil = useSumoStore((s) => s.roundCountdownUntil);
  const matchFinished = useSumoStore((s) => s.matchFinished);

  // Smooth 100ms tick during the 3-second between-round countdown so numerals never stall
  const [nowTick, setNowTick] = useState(() => performance.now());
  useEffect(() => {
    if (roundCountdownUntil <= 0) return;
    setNowTick(performance.now());
    const id = window.setInterval(() => setNowTick(performance.now()), 90);
    return () => window.clearInterval(id);
  }, [roundCountdownUntil]);

  if (partyMode !== 'sumo' || phase === 'menu' || phase === 'lobby' || phase === 'intro') return null;

  const now = Math.max(nowTick, performance.now());
  const countdownRemMs = roundCountdownUntil > 0 ? Math.max(0, roundCountdownUntil - now) : 0;
  const countdownSec = countdownRemMs > 0 ? Math.ceil(countdownRemMs / 1000) : 0;

  const aliveCount = fighters.filter((f) => f.alive).length;
  const sorted = [...fighters].sort((a, b) => b.score - a.score);
  const showBanner = !countdownSec && banner && banner.until > now;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 25, pointerEvents: 'none', color: INK, fontFamily: UI_FONT_ARCADE }}>
      {/* TOP BAR — Opaque Arcade Stickers (Zero Glassmorphism, Zero Clutter) */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 14,
          right: 14,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 10,
        }}
      >
        {/* Top-Left Compact 44x44 Arcade Menu Button */}
        <button
          onClick={() => {
            audioManager.playSfx('ui_click', 0.45);
            useGameStore.getState().returnToMenu();
          }}
          style={arcadeMenuBtn}
          title="Menü (ESC)"
        >
          <span style={{ fontSize: 16, fontWeight: 900, lineHeight: 1 }}>≡</span>
          <span style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: '0.06em', opacity: 0.75 }}>ESC</span>
        </button>

        {/* Top-Center Skewed Opaque Arcade Match Plate (<= 42px tall) */}
        <div
          style={{
            ...arcadeSticker(CREAM, INK),
            height: 42,
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div style={{ transform: 'skewX(5deg)', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
              <span style={{ fontSize: 10, fontWeight: 900, color: '#64748b' }}>R</span>
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 23, fontWeight: 900, color: '#ea580c', lineHeight: 1 }}>
                {round}/{totalRounds}
              </span>
            </div>

            <div style={{ width: 2, height: 20, background: INK, opacity: 0.2 }} />

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
              <span style={{ fontSize: 10, fontWeight: 900, color: '#64748b' }}>AYAKTA</span>
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 23, fontWeight: 900, color: INK, lineHeight: 1 }}>
                {aliveCount}/6
              </span>
            </div>

            <div style={{ width: 2, height: 20, background: INK, opacity: 0.2 }} />

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
              <span style={{ fontSize: 10, fontWeight: 900, color: '#64748b' }}>ZEMİN</span>
              <span
                style={{
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 23,
                  fontWeight: 900,
                  lineHeight: 1,
                  color: intactTiles === 0 ? '#dc2626' : shakingTiles > 0 ? '#ea580c' : '#0284c7',
                }}
              >
                {intactTiles === 0 ? 'SON' : `${intactTiles}/${totalTiles}`}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Opaque Mini Rank Ticket (Top 3 only) */}
        <div
          style={{
            ...arcadeSticker('#181C24', '#ffffff'),
            padding: '6px 11px',
            minWidth: 146,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ transform: 'skewX(5deg)', display: 'flex', flexDirection: 'column', gap: 3 }}>
            {sorted.slice(0, 3).map((f, idx) => (
              <div
                key={f.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 11,
                  fontWeight: f.isLocal ? 900 : 700,
                  color: f.isLocal ? '#38bdf8' : f.alive ? '#f8fafc' : '#64748b',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      background: idx === 0 ? '#facc15' : '#2c3342',
                      color: idx === 0 ? INK : '#cbd5e1',
                      fontSize: 9.5,
                      fontWeight: 900,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span>{f.name}</span>
                </span>
                <span style={{ color: '#facc15', fontWeight: 900 }}>{f.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3-SECOND BETWEEN-ROUND COUNTDOWN (3 - 2 - 1) + NEW ABILITY REVEAL */}
      {countdownSec > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              ...arcadeSticker('#f97316', '#ffffff'),
              padding: '5px 18px',
              fontSize: 14,
              fontWeight: 900,
              letterSpacing: '0.12em',
            }}
          >
            <span style={{ display: 'inline-block', transform: 'skewX(5deg)' }}>
              RAUND {round} / {totalRounds} · HAZIRLAN!
            </span>
          </div>

          <div
            key={countdownSec}
            className="chaos-count-pop"
            style={{
              fontFamily: UI_FONT_DISPLAY,
              fontSize: 'clamp(96px, 16vw, 152px)',
              fontWeight: 900,
              lineHeight: 0.88,
              color: countdownSec === 1 ? '#facc15' : '#ffffff',
              WebkitTextStroke: `4px ${INK}`,
              textShadow: `0 8px 0 ${INK}`,
            }}
          >
            {countdownSec}
          </div>

          <div
            style={{
              ...arcadeSticker(CREAM, INK),
              padding: '7px 16px',
              textAlign: 'center',
              maxWidth: 320,
            }}
          >
            <div style={{ transform: 'skewX(5deg)' }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#ea580c' }}>
                YETENEK [E]: {localAbility.name.toUpperCase()}
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginTop: 2 }}>
                {localAbility.description}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Center Action Comic Sticker Toast */}
      {showBanner && (
        <div
          className="chaos-toast-pop"
          style={{
            ...arcadeSticker(banner.color, banner.color === '#facc15' ? INK : '#ffffff'),
            position: 'absolute',
            top: 66,
            left: '50%',
            transform: 'translateX(-50%) skewX(-5deg)',
            padding: '6px 18px',
            fontFamily: UI_FONT_DISPLAY,
            fontSize: 21,
            fontWeight: 900,
            letterSpacing: '0.08em',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ display: 'inline-block', transform: 'skewX(5deg)' }}>{banner.text}</span>
        </div>
      )}

      {/* BOTTOM-RIGHT: SEPARATED DESKTOP vs TOUCH CONTROLS */}
      {phase === 'playing' && !matchFinished && (
        inputMode === 'touch' ? (
          /* TOUCH MODE: Tactile 3D Arcade Push-Buttons (Zero Blurry Neon Glows!) */
          <div
            style={{
              position: 'absolute',
              right: 16,
              bottom: 16,
              display: 'grid',
              gridTemplateColumns: '64px 82px',
              gridTemplateRows: '64px 82px',
              gap: 10,
              alignItems: 'center',
              justifyItems: 'center',
              pointerEvents: 'auto',
              touchAction: 'none',
            }}
          >
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                sumoInputs.abilityRequested = true;
              }}
              disabled={abilityCooldown > 0}
              style={arcadePushBtn(localAbility.accent, 64, localAbility.accent === '#facc15' ? INK : '#ffffff', abilityCooldown > 0)}
            >
              <span style={{ fontSize: abilityCooldown > 0 ? 18 : 9.5, lineHeight: 1.05, textAlign: 'center' }}>
                {abilityCooldown > 0 ? Math.ceil(abilityCooldown) : localAbility.shortLabel}
              </span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                sumoInputs.jumpRequested = true;
              }}
              style={arcadePushBtn('#22c55e', 62, '#ffffff', false)}
            >
              <span style={{ fontSize: 11.5 }}>ZIPLA</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                sumoInputs.dashRequested = true;
              }}
              style={arcadePushBtn('#0ea5e9', 64, '#ffffff', dashCooldown > 0)}
            >
              <span style={{ fontSize: dashCooldown > 0 ? 15 : 11.5 }}>
                {dashCooldown > 0 ? dashCooldown.toFixed(1) : 'ATIL'}
              </span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                sumoInputs.punchRequested = true;
              }}
              style={arcadePushBtn('#ef4444', 82, '#ffffff', punchCooldown > 0)}
            >
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 18, letterSpacing: '0.04em' }}>YUMRUK</span>
            </button>
          </div>
        ) : (
          /* DESKTOP MODE: Sleek Transparent Keycaps slightly above bottom-right + Compact Cooldown Stickers */
          <div
            style={{
              position: 'absolute',
              right: 18,
              bottom: 16,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, marginBottom: 4 }}>
              {[
                { k: 'SOL TIK', label: 'Yumruk' },
                { k: 'SPACE', label: 'Zıpla' },
                { k: 'SHIFT', label: 'Atıl' },
                { k: 'E', label: 'Yetenek' },
              ].map((item) => (
                <div
                  key={item.k}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    fontSize: 11,
                    fontWeight: 700,
                    color: 'rgba(255, 255, 255, 0.82)',
                    textShadow: '0 1px 4px rgba(0, 0, 0, 0.75)',
                  }}
                >
                  <span>{item.label}</span>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: 6,
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.34)',
                      color: 'rgba(255, 255, 255, 0.92)',
                      fontSize: 10,
                      fontWeight: 800,
                    }}
                  >
                    {item.k}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  ...arcadeSticker(dashCooldown > 0 ? '#181C24' : '#0ea5e9', '#ffffff'),
                  padding: '7px 13px',
                  opacity: dashCooldown > 0 ? 0.78 : 1,
                }}
              >
                <div style={{ transform: 'skewX(5deg)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 10, fontWeight: 900, background: INK, color: '#ffffff', padding: '2px 5px', borderRadius: 4 }}>
                    SHIFT
                  </span>
                  <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 17, fontWeight: 900 }}>
                    {dashCooldown > 0 ? `${dashCooldown.toFixed(1)}s` : 'ATIL'}
                  </span>
                </div>
              </div>

              <div
                style={{
                  ...arcadeSticker(
                    abilityCooldown > 0 ? '#181C24' : localAbility.accent,
                    abilityCooldown > 0 ? '#94a3b8' : localAbility.accent === '#facc15' ? INK : '#ffffff'
                  ),
                  padding: '7px 14px',
                }}
              >
                <div style={{ transform: 'skewX(5deg)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 10, fontWeight: 900, background: INK, color: '#ffffff', padding: '2px 6px', borderRadius: 4 }}>
                    E
                  </span>
                  <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 17, fontWeight: 900 }}>
                    {abilityCooldown > 0 ? `${Math.ceil(abilityCooldown)}s` : localAbility.shortLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* FINAL PODIUM OVERLAY — Opaque Arcade Winner Card */}
      {matchFinished && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 45,
            pointerEvents: 'auto',
            background: 'rgba(10, 12, 18, 0.76)',
            display: 'flex',
            alignItems: 'safe center',
            justifyContent: 'center',
            overflowY: 'auto',
            padding: 18,
          }}
        >
          <div
            style={{
              ...arcadeModalCard,
              width: 'min(460px, 94vw)',
              padding: '24px 26px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                background: '#f97316',
                color: '#ffffff',
                border: `2.5px solid ${INK}`,
                padding: '3px 14px',
                borderRadius: 8,
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: '0.14em',
              }}
            >
              DEV MASA SUMOSU · FİNAL
            </div>
            <div style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 'clamp(30px, 6vw, 44px)', fontWeight: 900, color: INK, lineHeight: 1 }}>
              ŞAMPİYON: {sorted[0]?.name}
            </div>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {sorted.map((f, idx) => (
                <div
                  key={f.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: idx === 0 ? '#fef08a' : '#f1f5f9',
                    border: `2.5px solid ${INK}`,
                  }}
                >
                  <span style={{ fontWeight: 900, fontSize: 13.5 }}>
                    #{idx + 1} {f.name}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                    {f.knockouts} Düşürme · <strong style={{ color: '#ea580c' }}>{f.score} P</strong>
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                onClick={() => {
                  audioManager.playSfx('ui_click', 0.5);
                  const gs = useGameStore.getState();
                  if (gs.mode === 'multiplayer') {
                    if (gs.isHost) socketClient.startMatch();
                    return;
                  }
                  useSumoStore.getState().initMatch(playerName, customization.color, totalRounds);
                  useGameStore.setState((s) => ({ phase: 'intro', introTimer: 5.0, matchId: s.matchId + 1 }));
                }}
                style={{
                  padding: '11px 22px',
                  background: '#f97316',
                  color: '#ffffff',
                  border: `3px solid ${INK}`,
                  borderRadius: 12,
                  boxShadow: `0 4px 0 ${INK}`,
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 18,
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                TEKRAR OYNA
              </button>
              <button
                onClick={() => {
                  audioManager.playSfx('ui_click', 0.45);
                  useGameStore.getState().returnToMenu();
                }}
                style={{
                  padding: '11px 20px',
                  background: '#e2e8f0',
                  color: INK,
                  border: `3px solid ${INK}`,
                  borderRadius: 12,
                  boxShadow: `0 4px 0 ${INK}`,
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 18,
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                ANA MENÜ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
