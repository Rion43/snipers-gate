import React from 'react';
import { Stance, useGameStore } from '../store/gameStore';
import { audioManager } from '../audio/AudioManager';
import { ChaosRoulette } from './ChaosRoulette';
import { ChaosAbilityHUD } from './ChaosAbilityHUD';
import {
  INK,
  TACTICAL_BG,
  tacticalBtnGhost,
  tacticalBtnPrimary,
  tacticalMenuBtn,
  tacticalModalCard,
  tacticalPlate,
  tacticalTextShadow,
  UI_FONT_BODY,
  UI_FONT_DISPLAY,
} from './uiTheme';

function StanceVectorIcon({ stance }: { stance: Stance }) {
  if (stance === 'prone') {
    return (
      <svg width="24" height="14" viewBox="0 0 24 14" fill="none">
        <circle cx="19" cy="6" r="2.2" fill="currentColor" />
        <path d="M2 10.5H16.5L18 8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
        <path d="M13 10.5L15.5 7.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (stance === 'crouch') {
    return (
      <svg width="16" height="18" viewBox="0 0 16 18" fill="none">
        <circle cx="9.5" cy="3.5" r="2.2" fill="currentColor" />
        <path d="M8.5 6.5L6.5 11L10.5 12.5L9.5 16.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        <path d="M6.5 11L3.5 15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      </svg>
    );
  }
  return (
    <svg width="14" height="20" viewBox="0 0 14 20" fill="none">
      <circle cx="7" cy="3" r="2.2" fill="currentColor" />
      <path d="M7 6V12.5M7 12.5L4.5 18.5M7 12.5L9.5 18.5M3.5 8.5H10.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" />
    </svg>
  );
}

export const HUD: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const partyMode = useGameStore((s) => s.partyMode);
  const mode = useGameStore((s) => s.mode);
  const role = useGameStore((s) => s.role);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const timeLeft = useGameStore((s) => s.timeLeft);
  const alarmActive = useGameStore((s) => s.alarmActive);
  const gateOpenRatio = useGameStore((s) => s.gateOpenRatio);
  const runners = useGameStore((s) => s.runners);
  const killfeed = useGameStore((s) => s.killfeed);

  // Runner HUD
  const stance = useGameStore((s) => s.stance);
  const hp = useGameStore((s) => s.hp);
  const inventory = useGameStore((s) => s.inventory);
  const runnerDistanceToGate = useGameStore((s) => s.runnerDistanceToGate);
  const medkitProgress = useGameStore((s) => s.medkitProgress);

  // Sniper HUD
  const scoped = useGameStore((s) => s.scoped);
  const zoomLevel = useGameStore((s) => s.zoomLevel);
  const breathCooldown = useGameStore((s) => s.breathCooldown);
  const thermalCooldown = useGameStore((s) => s.thermalCooldown);
  const ammoInMag = useGameStore((s) => s.ammoInMag);
  const ammoReserve = useGameStore((s) => s.ammoReserve);
  const isReloading = useGameStore((s) => s.isReloading);
  const reloadStartedAt = useGameStore((s) => s.reloadStartedAt);
  const breathActive = useGameStore((s) => s.breathActive);
  const thermalActive = useGameStore((s) => s.thermalActive);
  const hitmarker = useGameStore((s) => s.hitmarker);

  // End screen
  const winner = useGameStore((s) => s.winner);
  const endReason = useGameStore((s) => s.endReason);

  if (partyMode !== 'sniper' || phase === 'menu' || phase === 'lobby' || phase === 'intro') return null;

  const runnerList = Object.values(runners);
  const aliveCount = runnerList.filter((r) => r.alive && !r.escaped).length;
  const escapedCount = runnerList.filter((r) => r.escaped).length;

  const mins = Math.floor(timeLeft / 60);
  const secs = Math.floor(timeLeft % 60);
  const timeText = `${mins}:${secs.toString().padStart(2, '0')}`;

  const reloadRatio = isReloading && reloadStartedAt > 0 ? Math.min(1, (performance.now() - reloadStartedAt) / 1600) : 0;

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 25, color: '#f1efe8' }}>
      {/* Subtle Rain Lens Droplets ONLY on the Rainy Night Classic Arena (crystal clear on sunny Toy Room & Kitchen!) */}
      {phase === 'playing' && selectedMap === 'classic' && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <div
            className="lens-fog-overlay"
            style={{
              position: 'fixed',
              inset: 0,
              opacity: role === 'sniper' && breathActive ? 0.04 : undefined,
              boxShadow: 'inset 0 0 110px 26px rgba(210, 224, 238, 0.22)',
              transition: 'opacity 0.5s ease',
            }}
          />
          {[
            { left: '8%', size: 8, delay: '0s', dur: '6.5s' },
            { left: '16%', size: 6, delay: '2.1s', dur: '7.8s' },
            { left: '84%', size: 7, delay: '1.2s', dur: '6.9s' },
            { left: '92%', size: 9, delay: '3.4s', dur: '7.4s' },
            { left: '24%', size: 5, delay: '4.5s', dur: '8.2s' },
            { left: '76%', size: 6, delay: '0.7s', dur: '7.2s' },
          ].map((d, i) => (
            <div
              key={i}
              className="lens-drop"
              style={{
                left: d.left,
                width: d.size,
                height: d.size * 1.55,
                animationDelay: d.delay,
                animationDuration: d.dur,
              }}
            />
          ))}
        </div>
      )}

      {/* Wounded Runner Pulsing Blood Vignette */}
      {role === 'runner' && hp === 1 && phase === 'playing' && (
        <div
          className="blood-vignette"
          style={{
            position: 'fixed',
            inset: 0,
            boxShadow: 'inset 0 0 95px 30px rgba(185, 28, 28, 0.78)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Sniper FLIR Thermal Tint */}
      {role === 'sniper' && thermalActive && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(185, 28, 28, 0.14)',
            boxShadow: 'inset 0 0 70px rgba(239, 68, 68, 0.42)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Sniper Tactical Mil-Dot Scope Reticle Overlay */}
      {role === 'sniper' && scoped && phase === 'playing' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background:
              'radial-gradient(circle at center, transparent 32%, rgba(4, 7, 11, 0.96) 52%, #020406 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            viewBox="-260 -260 520 520"
            style={{ position: 'absolute', width: 'min(86vmin, 520px)', height: 'min(86vmin, 520px)', opacity: 0.92 }}
          >
            <circle cx="0" cy="0" r="245" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.8" />
            {/* Dark outer contrast halo behind reticle lines so scope stays razor-sharp on bright sunny maps */}
            <line x1="-260" y1="0" x2="-14" y2="0" stroke="rgba(0,0,0,0.65)" strokeWidth="2.8" />
            <line x1="14" y1="0" x2="260" y2="0" stroke="rgba(0,0,0,0.65)" strokeWidth="2.8" />
            <line x1="0" y1="-260" x2="0" y2="-14" stroke="rgba(0,0,0,0.65)" strokeWidth="2.8" />
            <line x1="0" y1="14" x2="0" y2="260" stroke="rgba(0,0,0,0.65)" strokeWidth="2.8" />
            <line x1="-260" y1="0" x2="-14" y2="0" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" />
            <line x1="14" y1="0" x2="260" y2="0" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" />
            <line x1="0" y1="-260" x2="0" y2="-14" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" />
            <line x1="0" y1="14" x2="0" y2="260" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" />
            <line x1="-260" y1="0" x2="-130" y2="0" stroke="#0b0e12" strokeWidth="5" />
            <line x1="130" y1="0" x2="260" y2="0" stroke="#0b0e12" strokeWidth="5" />
            <line x1="0" y1="130" x2="0" y2="260" stroke="#0b0e12" strokeWidth="5" />
            {[-90, -60, -30, 30, 60, 90].map((v) => (
              <React.Fragment key={v}>
                <line x1={v} y1="-5" x2={v} y2="5" stroke="rgba(0,0,0,0.6)" strokeWidth="2.6" />
                <line x1="-5" y1={v} x2="5" y2={v} stroke="rgba(0,0,0,0.6)" strokeWidth="2.6" />
                <line x1={v} y1="-5" x2={v} y2="5" stroke="rgba(255,255,255,0.88)" strokeWidth="1.3" />
                <line x1="-5" y1={v} x2="5" y2={v} stroke="rgba(255,255,255,0.88)" strokeWidth="1.3" />
              </React.Fragment>
            ))}
            <circle cx="0" cy="0" r="3.4" fill="rgba(0,0,0,0.7)" />
            <circle cx="0" cy="0" r="2.2" fill="#ef4444" />
          </svg>

          <div
            style={{
              position: 'absolute',
              bottom: '20%',
              display: 'flex',
              gap: 20,
              fontFamily: "'Barlow Condensed', sans-serif",
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.18em',
              color: '#d9a441',
              textShadow: '0 1px 6px #000',
            }}
          >
            <span>OPTIC {zoomLevel.toFixed(1)}X</span>
            <span>ZERO 60M</span>
            {breathActive && <span style={{ color: '#7dd3fc' }}>STABILIZED</span>}
          </div>
        </div>
      )}

      {/* High-Contrast Dark-Outlined Unscoped Crosshair (Readable on bright sunny ToyRoom/Pool/Candy maps!) */}
      {role === 'sniper' && !scoped && phase === 'playing' && (
        <svg
          width="28"
          height="28"
          viewBox="-14 -14 28 28"
          style={{
            position: 'fixed',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <line x1="-10" y1="0" x2="-3.8" y2="0" stroke="rgba(0,0,0,0.85)" strokeWidth="3.2" />
          <line x1="3.8" y1="0" x2="10" y2="0" stroke="rgba(0,0,0,0.85)" strokeWidth="3.2" />
          <line x1="0" y1="-10" x2="0" y2="-3.8" stroke="rgba(0,0,0,0.85)" strokeWidth="3.2" />
          <line x1="0" y1="3.8" x2="0" y2="10" stroke="rgba(0,0,0,0.85)" strokeWidth="3.2" />
          <line x1="-10" y1="0" x2="-3.8" y2="0" stroke="#ffffff" strokeWidth="1.4" />
          <line x1="3.8" y1="0" x2="10" y2="0" stroke="#ffffff" strokeWidth="1.4" />
          <line x1="0" y1="-10" x2="0" y2="-3.8" stroke="#ffffff" strokeWidth="1.4" />
          <line x1="0" y1="3.8" x2="0" y2="10" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="0" cy="0" r="2.3" fill="rgba(0,0,0,0.85)" />
          <circle cx="0" cy="0" r="1.4" fill="#ef4444" />
        </svg>
      )}

      {/* Multi-Shape Ballistic Hitmarker (Diamond ring for Headshot, bold X for Body, Square for Crate — colorblind-safe!) */}
      {role === 'sniper' && hitmarker && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            pointerEvents: 'none',
          }}
        >
          <svg width="42" height="42" viewBox="-21 -21 42 42">
            {hitmarker.type === 'headshot' && (
              <polygon points="0,-16 16,0 0,16 -16,0" fill="none" stroke="#facc15" strokeWidth="2.2" />
            )}
            {[
              [-13, -13, -5, -5],
              [13, -13, 5, -5],
              [-13, 13, -5, 5],
              [13, 13, 5, 5],
            ].map(([x1, y1, x2, y2], idx) => (
              <React.Fragment key={idx}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(0,0,0,0.8)" strokeWidth="4.4" />
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={
                    hitmarker.type === 'headshot'
                      ? '#facc15'
                      : hitmarker.type === 'body'
                      ? '#ef4444'
                      : '#ffffff'
                  }
                  strokeWidth={hitmarker.type === 'headshot' ? '2.5' : '2.0'}
                />
              </React.Fragment>
            ))}
          </svg>
          <div
            style={{
              marginTop: 8,
              fontFamily: "'Barlow Condensed', sans-serif",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.22em',
              color:
                hitmarker.type === 'headshot'
                  ? '#d9a441'
                  : hitmarker.type === 'body'
                  ? '#f87171'
                  : '#cbd5e1',
              textShadow: '0 2px 8px #000',
            }}
          >
            {hitmarker.label}
          </div>
        </div>
      )}

      {/* TOP-LEFT: Minimal 42x42 Matte Tactical Menu Button (Zero Redundant Role Pill!) */}
      <div style={{ position: 'absolute', top: 12, left: 14, pointerEvents: 'auto' }}>
        <button
          onClick={() => {
            audioManager.playSfx('ui_click', 0.45);
            useGameStore.getState().returnToMenu();
          }}
          style={tacticalMenuBtn}
          title="Menü (ESC)"
        >
          <span style={{ fontSize: 16, fontWeight: 900, lineHeight: 1 }}>≡</span>
          <span style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: '0.08em', opacity: 0.7 }}>ESC</span>
        </button>
      </div>

      {/* TOP-CENTER: Razor-Slim Chamfered Solid Matte Match Bar (<= 40px, Zero Blur!) */}
      <div
        style={{
          ...tacticalPlate,
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          height: 40,
          borderTop: `3px solid ${alarmActive ? '#ef4444' : role === 'sniper' ? '#f5b82e' : '#00d1ff'}`,
          padding: '0 22px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div
          style={{
            fontFamily: UI_FONT_DISPLAY,
            fontSize: 27,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '0.04em',
            fontVariantNumeric: 'tabular-nums',
            color: alarmActive ? '#ef4444' : '#ffffff',
          }}
        >
          {timeText}
        </div>

        {alarmActive && (
          <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 13, fontWeight: 800, color: '#f87171', letterSpacing: '0.08em' }}>
            KAPI {Math.round(gateOpenRatio * 100)}%
          </span>
        )}

        <div style={{ width: 1, height: 20, background: 'rgba(255, 255, 255, 0.16)' }} />

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <span style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.08em' }}>AKTİF</span>
          <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 22, fontWeight: 900, color: '#ffffff', lineHeight: 1 }}>
            {aliveCount}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <span style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.08em' }}>KAÇAN</span>
          <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 22, fontWeight: 900, color: '#34d399', lineHeight: 1 }}>
            {escapedCount}
          </span>
        </div>

        {role === 'runner' && (
          <>
            <div style={{ width: 1, height: 20, background: 'rgba(255, 255, 255, 0.16)' }} />
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.08em' }}>GATE</span>
              <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 22, fontWeight: 900, color: '#34d399', lineHeight: 1 }}>
                {runnerDistanceToGate}M
              </span>
            </div>
          </>
        )}
      </div>

      {/* TOP-RIGHT: Crisp Matte Tactical Killfeed */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 5,
          fontFamily: UI_FONT_BODY,
        }}
      >
        {killfeed.map((k) => (
          <div
            key={k.id}
            style={{
              background: TACTICAL_BG,
              borderRight: `3px solid ${k.headshot ? '#f5b82e' : k.escaped ? '#34d399' : '#ef4444'}`,
              boxShadow: '0 3px 0 rgba(0,0,0,0.45)',
              padding: '5px 11px',
              fontSize: 11,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <span style={{ color: k.escaped ? '#34d399' : '#cbd5e1' }}>{k.killer}</span>
            <span
              style={{
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 12,
                fontWeight: 900,
                padding: '0 5px',
                background: k.headshot ? '#f5b82e' : k.escaped ? '#10b981' : '#dc2626',
                color: k.headshot ? INK : '#ffffff',
              }}
            >
              {k.escaped ? 'KAÇTI' : k.headshot ? 'HS' : 'AWP'}
            </span>
            <span style={{ color: '#ffffff' }}>{k.victim}</span>
          </div>
        ))}
      </div>

      {/* RUNNER TACTICAL WARNINGS & FLOATING BORDERLESS TELEMETRY */}
      {role === 'runner' && phase === 'playing' && (
        <>
          {thermalActive && (
            <div
              style={{
                position: 'absolute',
                top: 60,
                left: '50%',
                transform: 'translateX(-50%)',
                background: '#991b1b',
                border: '2px solid #ef4444',
                boxShadow: '0 4px 0 rgba(0,0,0,0.55)',
                padding: '5px 16px',
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 15,
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: '#ffffff',
                whiteSpace: 'nowrap',
              }}
            >
              TERMAL TARAMA AKTİF · GİZLENMEK İÇİN YERE YAT [Z]
            </div>
          )}

          {medkitProgress > 0 && (
            <div
              style={{
                position: 'absolute',
                bottom: 72,
                left: '50%',
                transform: 'translateX(-50%)',
                background: TACTICAL_BG,
                border: '1px solid #34d399',
                boxShadow: '0 4px 0 rgba(0,0,0,0.55)',
                padding: '8px 14px',
                width: 220,
              }}
            >
              <div
                style={{
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  marginBottom: 5,
                  color: '#34d399',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>İLK YARDIM</span>
                <span>{Math.round(medkitProgress * 100)}%</span>
              </div>
              <div style={{ height: 5, background: '#262b33' }}>
                <div style={{ height: '100%', width: `${medkitProgress * 100}%`, background: '#34d399' }} />
              </div>
            </div>
          )}

          {/* Floating Borderless Health, Stance & Item Readout (CS2 / Valorant Style — Zero Glass Pill!) */}
          <div
            style={{
              position: 'absolute',
              bottom: 18,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.88))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[1, 2].map((seg) => (
                  <div
                    key={seg}
                    style={{
                      width: 28,
                      height: 8,
                      transform: 'skewX(-12deg)',
                      background:
                        hp >= seg
                          ? hp === 1
                            ? '#ef4444'
                            : '#22c55e'
                          : 'rgba(255, 255, 255, 0.22)',
                      border: '1px solid #111318',
                    }}
                  />
                ))}
              </div>
              <span
                style={{
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  color: hp === 2 ? '#ffffff' : '#f87171',
                  textShadow: tacticalTextShadow,
                }}
              >
                {hp === 2 ? '100 HP' : 'YARALI'}
              </span>
            </div>

            <div style={{ width: 2, height: 18, background: 'rgba(255, 255, 255, 0.3)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#00d1ff' }}>
              <StanceVectorIcon stance={stance} />
              <span
                style={{
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  textShadow: tacticalTextShadow,
                }}
              >
                {stance === 'stand' ? 'AYAKTA' : stance === 'crouch' ? 'EĞİLME' : 'YATIŞ'}
              </span>
            </div>

            {inventory !== 'none' && useGameStore.getState().inputMode !== 'touch' && (
              <>
                <div style={{ width: 2, height: 18, background: 'rgba(255, 255, 255, 0.3)' }} />
                <div
                  style={{
                    background: '#f5b82e',
                    color: INK,
                    padding: '2px 9px',
                    fontFamily: UI_FONT_DISPLAY,
                    fontSize: 14,
                    fontWeight: 900,
                    letterSpacing: '0.06em',
                  }}
                >
                  [E] {inventory === 'smoke' ? 'SİS BOMBASI' : 'YEM TAŞI'}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* SNIPER FLOATING BORDERLESS AMMO & TACTICAL STATUS (Zero Glass Box!) */}
      {role === 'sniper' && phase === 'playing' && (
        <div
          style={{
            position: 'absolute',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 5,
            filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.9))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {/* Inline Breath & Thermal Cooldown Chips (Desktop only — mobile has dedicated circular buttons!) */}
            {useGameStore.getState().inputMode !== 'touch' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <span
                style={{
                  background: breathActive ? '#0284c7' : TACTICAL_BG,
                  border: `1px solid ${breathActive ? '#38bdf8' : 'rgba(255,255,255,0.2)'}`,
                  padding: '2px 8px',
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 13,
                  fontWeight: 800,
                  color: breathActive ? '#ffffff' : breathCooldown > 0 ? '#94a3b8' : '#e2e8f0',
                }}
              >
                [SHIFT] {breathActive ? 'SABİT' : breathCooldown > 0 ? `${Math.ceil(breathCooldown)}S` : 'NEFES'}
              </span>
              <span
                style={{
                  background: thermalActive ? '#dc2626' : TACTICAL_BG,
                  border: `1px solid ${thermalActive ? '#f87171' : 'rgba(255,255,255,0.2)'}`,
                  padding: '2px 8px',
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 13,
                  fontWeight: 800,
                  color: thermalActive ? '#ffffff' : thermalCooldown > 0 ? '#94a3b8' : '#e2e8f0',
                }}
              >
                [T] {thermalActive ? 'TERMAL' : thermalCooldown > 0 ? `${Math.ceil(thermalCooldown)}S` : 'TERMAL'}
              </span>
            </div>
            )}

            {useGameStore.getState().inputMode !== 'touch' && (
              <div style={{ width: 2, height: 22, background: 'rgba(255,255,255,0.25)' }} />
            )}

            {/* 5 Individual .338 Round Silhouettes + Crisp Floating Numerals */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end' }}>
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      width: 5,
                      height: 17,
                      background:
                        idx < ammoInMag
                          ? ammoInMag === 1
                            ? '#ef4444'
                            : '#f5b82e'
                          : 'rgba(255, 255, 255, 0.2)',
                      clipPath: 'polygon(50% 0%, 100% 24%, 100% 100%, 0% 100%, 0% 24%)',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <span
                  style={{
                    fontFamily: UI_FONT_DISPLAY,
                    fontSize: 32,
                    fontWeight: 900,
                    lineHeight: 0.9,
                    color: ammoInMag <= 1 ? '#ef4444' : '#ffffff',
                    textShadow: tacticalTextShadow,
                  }}
                >
                  {ammoInMag}
                </span>
                <span
                  style={{
                    fontFamily: UI_FONT_DISPLAY,
                    fontSize: 17,
                    fontWeight: 700,
                    color: 'rgba(255, 255, 255, 0.65)',
                    textShadow: tacticalTextShadow,
                  }}
                >
                  / {ammoReserve}
                </span>
              </div>

              {isReloading ? (
                <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 14, fontWeight: 900, color: '#f5b82e', letterSpacing: '0.08em' }}>
                  DOLDURULUYOR
                </span>
              ) : ammoInMag <= 1 ? (
                <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 14, fontWeight: 900, color: '#ef4444', letterSpacing: '0.08em' }}>
                  [R] ŞARJÖR
                </span>
              ) : null}
            </div>
          </div>

          {isReloading && (
            <div style={{ width: 180, height: 4, background: 'rgba(0,0,0,0.65)', border: '1px solid rgba(255,255,255,0.2)' }}>
              <div style={{ width: `${Math.round(reloadRatio * 100)}%`, height: '100%', background: '#f5b82e' }} />
            </div>
          )}
        </div>
      )}

      {/* Chaos Mode 5s Freeze + CS:GO Case-Opening Roulette & Circular Cooldown HUD */}
      <ChaosRoulette />
      <ChaosAbilityHUD />

      {/* SLOW-MO CINEMATIC BANNER */}
      {phase === 'slowmo' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.22)',
          }}
        >
          <div
            className="slowmo-banner"
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontSize: 38,
              fontWeight: 800,
              color: '#d9a441',
              textShadow: '0 4px 28px rgba(0,0,0,0.9)',
            }}
          >
            FINAL SHOT
          </div>
        </div>
      )}

      {/* AAA EDITORIAL MATCH END OVERLAY */}
      {phase === 'ended' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(6, 8, 11, 0.84)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'auto',
            zIndex: 40,
          }}
        >
          <div
            style={{
              ...tacticalModalCard,
              width: '90%',
              maxWidth: 440,
              borderTop: `4px solid ${winner === 'runners' ? '#34d399' : '#f5b82e'}`,
              padding: '28px 32px',
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.26em',
                color: winner === 'runners' ? '#34d399' : '#d9a441',
                marginBottom: 8,
              }}
            >
              OPERASYON RAPORU
            </div>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: 40,
                fontWeight: 800,
                letterSpacing: '0.06em',
                lineHeight: 0.95,
                color: '#f5f2ea',
              }}
            >
              {winner === 'runners' ? 'KAÇANLAR KAZANDI' : 'SNIPER KAZANDI'}
            </h2>
            <p
              style={{
                margin: '12px 0 26px',
                fontSize: 13,
                color: 'rgba(241, 239, 232, 0.68)',
                lineHeight: 1.5,
              }}
            >
              {endReason}
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              {(mode === 'runner_solo' || mode === 'sniper_solo') && (
                <button
                  onClick={() => {
                    audioManager.playSfx('ui_click', 0.45);
                    useGameStore.getState().startSoloMatch(mode);
                  }}
                  style={{
                    ...tacticalBtnPrimary('#f5b82e', INK),
                    flex: 1,
                  }}
                >
                  TEKRAR OYNA
                </button>
              )}
              <button
                onClick={() => {
                  audioManager.playSfx('ui_click', 0.45);
                  useGameStore.getState().returnToMenu();
                }}
                style={{
                  ...tacticalBtnGhost,
                  flex: 1,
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
