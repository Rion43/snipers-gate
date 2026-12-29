import React from 'react';
import { useGameStore } from '../../store/gameStore';
import { CROWN_WIN_TIME, useCrownStore } from './crownStore';
import { crownInputs } from './CrownScene';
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

export const CrownHUD: React.FC = () => {
  const partyMode = useGameStore((s) => s.partyMode);
  const phase = useGameStore((s) => s.phase);
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const inputMode = useGameStore((s) => s.inputMode);

  const matchTimeLeft = useCrownStore((s) => s.matchTimeLeft);
  const fighters = useCrownStore((s) => s.fighters);
  const crown = useCrownStore((s) => s.crown);
  const localAbility = useCrownStore((s) => s.localAbility);
  const abilityCooldown = useCrownStore((s) => s.abilityCooldown);
  const punchCooldown = useCrownStore((s) => s.punchCooldown);
  const dashCooldown = useCrownStore((s) => s.dashCooldown);
  const banner = useCrownStore((s) => s.banner);
  const matchFinished = useCrownStore((s) => s.matchFinished);

  if (partyMode !== 'crown' || phase === 'menu' || phase === 'lobby' || phase === 'intro') return null;

  const sorted = [...fighters].sort((a, b) => {
    if (Math.abs(b.crownTime - a.crownTime) > 0.01) return b.crownTime - a.crownTime;
    if (Math.abs(b.longestHold - a.longestHold) > 0.01) return b.longestHold - a.longestHold;
    return b.steals - a.steals;
  });
  const holder = crown.state === 'held' ? fighters.find((f) => f.id === crown.holderId) : null;
  const holderRatio = holder ? Math.min(1, holder.crownTime / CROWN_WIN_TIME) : 0;
  const showBanner = banner && banner.until > performance.now();

  const mins = Math.floor(matchTimeLeft / 60);
  const secs = Math.floor(matchTimeLeft % 60);
  const clockText = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 25, pointerEvents: 'none', color: INK, fontFamily: UI_FONT_ARCADE }}>
      {/* TOP BAR — Opaque Arcade Stickers */}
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
        {/* Top-Left Compact 44x44 Menu Sticker */}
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

        {/* Top-Center Skewed Crown Holder + 25s Progress Plate */}
        <div
          style={{
            ...arcadeSticker(CREAM, INK),
            padding: '5px 16px 6px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minWidth: 240,
          }}
        >
          <div style={{ transform: 'skewX(5deg)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span
                style={{
                  background: holder ? '#facc15' : '#e2e8f0',
                  border: `2px solid ${INK}`,
                  borderRadius: 6,
                  padding: '1px 7px',
                  fontSize: 11,
                  fontWeight: 900,
                }}
              >
                TAÇ
              </span>
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 21, fontWeight: 900, color: holder ? '#b45309' : '#64748b', lineHeight: 1 }}>
                {holder ? `${holder.name} · ${holder.crownTime.toFixed(1)}s` : 'SERBEST!'}
              </span>
            </div>

            <div style={{ width: 2, height: 18, background: INK, opacity: 0.2 }} />

            <span
              style={{
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 21,
                fontWeight: 900,
                color: matchTimeLeft < 15 ? '#dc2626' : INK,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
              }}
            >
              {clockText}
            </span>
          </div>

          {/* 25-Second Victory Progress Bar */}
          <div style={{ transform: 'skewX(5deg)', width: '100%', height: 6, background: '#cbd5e1', border: `1.5px solid ${INK}`, borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.round(holderRatio * 100)}%`,
                height: '100%',
                background: holder?.isLocal ? '#22c55e' : '#f59e0b',
              }}
            />
          </div>
        </div>

        {/* Top-Right Opaque Top-3 Crown Time Ticket */}
        <div
          style={{
            ...arcadeSticker('#181C24', '#ffffff'),
            padding: '6px 11px',
            minWidth: 152,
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
                  color: f.isLocal ? '#38bdf8' : '#f8fafc',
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
                <span style={{ color: '#facc15', fontWeight: 900 }}>{f.crownTime.toFixed(1)}s</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Center Comic Action Banner */}
      {showBanner && (
        <div
          className="chaos-toast-pop"
          style={{
            ...arcadeSticker(banner.color, banner.color === '#facc15' ? INK : '#ffffff'),
            position: 'absolute',
            top: 72,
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
                crownInputs.abilityRequested = true;
              }}
              disabled={abilityCooldown > 0}
              style={arcadePushBtn(localAbility.accent, 64, localAbility.accent === '#facc15' ? INK : '#ffffff', abilityCooldown > 0)}
            >
              <span style={{ fontSize: abilityCooldown > 0 ? 18 : 9.5, textAlign: 'center', lineHeight: 1.05 }}>
                {abilityCooldown > 0 ? Math.ceil(abilityCooldown) : localAbility.shortLabel}
              </span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                crownInputs.jumpRequested = true;
              }}
              style={arcadePushBtn('#22c55e', 62, '#ffffff', false)}
            >
              <span style={{ fontSize: 11.5 }}>ZIPLA</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                audioManager.unlock();
                crownInputs.dashRequested = true;
              }}
              disabled={dashCooldown > 0}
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
                crownInputs.punchRequested = true;
              }}
              disabled={punchCooldown > 0}
              style={arcadePushBtn('#f59e0b', 82, INK, punchCooldown > 0)}
            >
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 18 }}>VUR</span>
            </button>
          </div>
        ) : (
          <div style={{ position: 'absolute', right: 18, bottom: 16, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, marginBottom: 4 }}>
              {[
                { k: 'SOL TIK', label: 'Vur / Çal' },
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
                    color: 'rgba(255, 255, 255, 0.85)',
                    textShadow: '0 1px 4px rgba(0, 0, 0, 0.8)',
                  }}
                >
                  <span>{item.label}</span>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: 6,
                      background: 'rgba(15, 23, 42, 0.25)',
                      border: '1px solid rgba(255, 255, 255, 0.42)',
                      color: 'rgba(255, 255, 255, 0.95)',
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
              <div style={{ ...arcadeSticker(dashCooldown > 0 ? '#181C24' : '#0ea5e9', '#ffffff'), padding: '7px 13px', opacity: dashCooldown > 0 ? 0.78 : 1 }}>
                <div style={{ transform: 'skewX(5deg)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 10, fontWeight: 900, background: INK, color: '#ffffff', padding: '2px 5px', borderRadius: 4 }}>SHIFT</span>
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
                  <span style={{ fontSize: 10, fontWeight: 900, background: INK, color: '#ffffff', padding: '2px 6px', borderRadius: 4 }}>E</span>
                  <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 17, fontWeight: 900 }}>
                    {abilityCooldown > 0 ? `${Math.ceil(abilityCooldown)}s` : localAbility.shortLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* FINAL PODIUM OVERLAY */}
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
                background: '#facc15',
                color: INK,
                border: `2.5px solid ${INK}`,
                padding: '3px 14px',
                borderRadius: 8,
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: '0.14em',
              }}
            >
              TAÇ KAPMACA · YENİ KRAL
            </div>
            <div style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 'clamp(30px, 6vw, 44px)', fontWeight: 900, color: INK, lineHeight: 1 }}>
              👑 {sorted[0]?.name}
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
                    {f.steals} Çalma · <strong style={{ color: '#b45309' }}>{f.crownTime.toFixed(1)}s</strong>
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
                  useCrownStore.getState().initMatch(playerName, customization.color);
                  useGameStore.setState((s) => ({ phase: 'intro', introTimer: 5.0, matchId: s.matchId + 1 }));
                }}
                style={{
                  padding: '11px 22px',
                  background: '#facc15',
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
