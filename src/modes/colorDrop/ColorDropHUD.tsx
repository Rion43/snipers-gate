import React, { useEffect, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { GRID_SIZE, TILE_SPACING, useColorDropStore } from './colorDropStore';
import { colorDropInputs } from './ColorDropScene';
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

function isLightColor(hex: string): boolean {
  const h = hex.toLowerCase();
  return h === '#facc15' || h === '#ffd92e' || h === '#fde047' || h === '#eab308';
}

export const ColorDropHUD: React.FC = () => {
  const partyMode = useGameStore((s) => s.partyMode);
  const phase = useGameStore((s) => s.phase);
  const totalRounds = useGameStore((s) => s.totalRounds);
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const inputMode = useGameStore((s) => s.inputMode);

  const round = useColorDropStore((s) => s.round);
  const wave = useColorDropStore((s) => s.wave);
  const waveDuration = useColorDropStore((s) => s.waveDuration);
  const waveTimeLeft = useColorDropStore((s) => s.waveTimeLeft);
  const target = useColorDropStore((s) => s.target);
  const tiles = useColorDropStore((s) => s.tiles);
  const wavePhase = useColorDropStore((s) => s.wavePhase);
  const players = useColorDropStore((s) => s.players);
  const localAbility = useColorDropStore((s) => s.localAbility);
  const abilityCooldown = useColorDropStore((s) => s.abilityCooldown);
  const punchCooldown = useColorDropStore((s) => s.punchCooldown);
  const banner = useColorDropStore((s) => s.banner);
  const roundCountdownUntil = useColorDropStore((s) => s.roundCountdownUntil);
  const matchFinished = useColorDropStore((s) => s.matchFinished);

  const [nowTick, setNowTick] = useState(() => performance.now());
  useEffect(() => {
    if (roundCountdownUntil <= 0) return;
    setNowTick(performance.now());
    const id = window.setInterval(() => setNowTick(performance.now()), 90);
    return () => window.clearInterval(id);
  }, [roundCountdownUntil]);

  if (partyMode !== 'colorDrop' || phase === 'menu' || phase === 'lobby' || phase === 'intro') return null;

  const now = Math.max(nowTick, performance.now());
  const countdownRemMs = roundCountdownUntil > 0 ? Math.max(0, roundCountdownUntil - now) : 0;
  const countdownSec = countdownRemMs > 0 ? Math.ceil(countdownRemMs / 1000) : 0;

  const aliveCount = players.filter((p) => p.alive).length;
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const showBanner = !countdownSec && banner && banner.until > now;
  const urgencyRatio = Math.max(0, Math.min(1, waveTimeLeft / Math.max(0.5, waveDuration)));
  const targetFg = isLightColor(target.accent) ? INK : '#ffffff';

  // Instant player safety readout so brand-new players immediately understand Color Drop!
  const localPlayer = players.find((p) => p.isLocal && p.alive);
  let localIsSafe: boolean | null = null;
  if (localPlayer && (wavePhase === 'running' || wavePhase === 'shaking') && !countdownSec) {
    const halfSpan = (GRID_SIZE * TILE_SPACING) / 2;
    const col = Math.floor((localPlayer.x + halfSpan) / TILE_SPACING);
    const row = Math.floor((localPlayer.z + halfSpan) / TILE_SPACING);
    const tileUnder =
      row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE ? tiles[row * GRID_SIZE + col] : null;
    if (tileUnder) {
      localIsSafe =
        tileUnder.locked ||
        (target.kind === 'color' ? tileUnder.colorId === target.colorId : tileUnder.symbolId === target.symbolId);
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 25, pointerEvents: 'none', color: INK, fontFamily: UI_FONT_ARCADE }}>
      {/* TOP BAR — Slim <=42px Opaque Arcade Stickers (Zero Jumbotron Clipping!) */}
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

        {/* Center Compact Target Swatch + Wave Timer Arcade Plate */}
        <div
          style={{
            ...arcadeSticker(CREAM, INK),
            padding: '5px 14px 6px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ transform: 'skewX(5deg)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 20, fontWeight: 900, color: '#475569', lineHeight: 1 }}>
              R{round}/{totalRounds}
            </span>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                background: target.accent,
                color: targetFg,
                border: `2.5px solid ${INK}`,
                borderRadius: 8,
                padding: '2px 10px',
              }}
            >
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 13, fontWeight: 900, opacity: 0.85, lineHeight: 1 }}>
                KOŞ →
              </span>
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 21, fontWeight: 900, lineHeight: 1 }}>
                {target.label}
              </span>
            </div>

            <span
              style={{
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 22,
                fontWeight: 900,
                lineHeight: 1,
                color: waveTimeLeft < 2.0 ? '#dc2626' : INK,
                minWidth: 40,
                textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {waveTimeLeft.toFixed(1)}s
            </span>

            <div style={{ width: 2, height: 18, background: INK, opacity: 0.2 }} />

            <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 20, fontWeight: 900, color: '#16a34a', lineHeight: 1 }}>
              {aliveCount}/6
            </span>
          </div>

          {/* Crisp Solid Urgency Progress Bar */}
          <div style={{ transform: 'skewX(5deg)', width: '100%', height: 5, background: '#cbd5e1', border: `1.5px solid ${INK}`, borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.round(urgencyRatio * 100)}%`,
                height: '100%',
                background: waveTimeLeft < 2.0 ? '#dc2626' : target.accent,
              }}
            />
          </div>

          {/* Live Beginner-Friendly Safety Indicator */}
          {localIsSafe !== null && (
            <div
              style={{
                transform: 'skewX(5deg)',
                alignSelf: 'center',
                marginTop: 1,
                padding: '1px 10px',
                borderRadius: 999,
                background: localIsSafe ? '#16a34a' : '#dc2626',
                color: '#ffffff',
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.06em',
              }}
            >
              {localIsSafe ? '✓ GÜVENDESİN — BURADA KAL!' : `⚠ YANLIŞ KARE! ${target.label} KAREYE KOŞ!`}
            </div>
          )}
        </div>

        {/* Top-Right Opaque Mini Scoreboard (Top 3 only) */}
        <div
          style={{
            ...arcadeSticker('#181C24', '#ffffff'),
            padding: '6px 11px',
            minWidth: 144,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ transform: 'skewX(5deg)', display: 'flex', flexDirection: 'column', gap: 3 }}>
            {sorted.slice(0, 3).map((p, idx) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 11,
                  fontWeight: p.isLocal ? 900 : 700,
                  color: p.isLocal ? '#38bdf8' : p.alive ? '#f8fafc' : '#64748b',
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
                  <span>{p.name}</span>
                </span>
                <span style={{ color: '#facc15', fontWeight: 900 }}>{p.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ANIMATED NEW ROUND BANNER & 3-2-1 COUNTDOWN (Round 2 / Round 3 — unmistakable transition!) */}
      {countdownSec > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            className="chaos-hero-reveal"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                ...arcadeSticker('#a855f7', '#ffffff'),
                padding: '5px 20px',
                fontSize: 14,
                fontWeight: 900,
                letterSpacing: '0.14em',
              }}
            >
              <span style={{ display: 'inline-block', transform: 'skewX(5deg)' }}>
                YENİ RAUND · {round} / {totalRounds}
              </span>
            </div>

            <div
              key={countdownSec}
              className="chaos-count-pop"
              style={{
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 'clamp(96px, 16vw, 150px)',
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
                maxWidth: 320,
              }}
            >
              <div style={{ transform: 'skewX(5deg)' }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#9333ea' }}>
                  YETENEK [E]: {localAbility.name.toUpperCase()}
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginTop: 2 }}>
                  {localAbility.description}
                </div>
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
            ...arcadeSticker(banner.color, isLightColor(banner.color) ? INK : '#ffffff'),
            position: 'absolute',
            top: 108,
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
          <span style={{ display: 'inline-block', transform: 'skewX(5deg)' }}>
            TUR {wave} · {banner.text}
          </span>
        </div>
      )}

      {/* BOTTOM-RIGHT: SEPARATED DESKTOP vs TOUCH CONTROLS */}
      {phase === 'playing' && !matchFinished && (
        inputMode === 'touch' ? (
          <div
            style={{
              position: 'absolute',
              right: 18,
              bottom: 18,
              display: 'flex',
              alignItems: 'flex-end',
              gap: 12,
              pointerEvents: 'auto',
              touchAction: 'none',
            }}
          >
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                colorDropInputs.abilityRequested = true;
              }}
              disabled={abilityCooldown > 0}
              style={arcadePushBtn(localAbility.accent, 68, isLightColor(localAbility.accent) ? INK : '#ffffff', abilityCooldown > 0)}
            >
              <span style={{ fontSize: abilityCooldown > 0 ? 18 : 9.5, textAlign: 'center', lineHeight: 1.05 }}>
                {abilityCooldown > 0 ? Math.ceil(abilityCooldown) : localAbility.shortLabel}
              </span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                colorDropInputs.punchRequested = true;
              }}
              disabled={punchCooldown > 0}
              style={arcadePushBtn('#a855f7', 82, '#ffffff', punchCooldown > 0)}
            >
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 18 }}>İT / VUR</span>
            </button>
          </div>
        ) : (
          /* DESKTOP MODE: Sleek Transparent Keycaps slightly above bottom-right + Compact Ability Sticker */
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
            {/* Modern Transparent Mini Keycap Hints */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 5,
                marginBottom: 4,
              }}
            >
              {[
                { k: 'SOL TIK / SPACE', label: 'İttir' },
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
                      letterSpacing: '0.04em',
                    }}
                  >
                    {item.k}
                  </span>
                </div>
              ))}
            </div>

            <div
              style={{
                ...arcadeSticker(
                  abilityCooldown > 0 ? '#181C24' : localAbility.accent,
                  abilityCooldown > 0 ? '#94a3b8' : isLightColor(localAbility.accent) ? INK : '#ffffff'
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
        )
      )}

      {/* FINAL PODIUM SCREEN — Opaque Arcade Winner Card */}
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
                background: '#a855f7',
                color: '#ffffff',
                border: `2.5px solid ${INK}`,
                padding: '3px 14px',
                borderRadius: 8,
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: '0.14em',
              }}
            >
              RENK & SEMBOL DÜŞÜŞÜ · FİNAL
            </div>
            <div style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 'clamp(30px, 6vw, 44px)', fontWeight: 900, color: INK, lineHeight: 1 }}>
              ŞAMPİYON: {sorted[0]?.name}
            </div>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {sorted.map((p, idx) => (
                <div
                  key={p.id}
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
                    #{idx + 1} {p.name}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                    {p.wins} Galibiyet · <strong style={{ color: '#9333ea' }}>{p.score} P</strong>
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
                  useColorDropStore.getState().initMatch(playerName, customization.color, totalRounds);
                  useGameStore.setState((s) => ({ phase: 'intro', introTimer: 5.0, matchId: s.matchId + 1 }));
                }}
                style={{
                  padding: '11px 22px',
                  background: '#a855f7',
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
