import React, { useEffect, useRef } from 'react';
import { useGameStore } from '../store/gameStore';
import { ALL_ABILITIES, RARITY_COLORS } from '../game/abilities';
import { inputState } from '../controls/inputState';
import { soundEngine } from '../audio/soundEngine';
import { haptics } from '../controls/haptics';
import { AbilityIcon } from './AbilityIcon';
import { INK, TACTICAL_BG, tacticalPlate, UI_FONT_DISPLAY } from './uiTheme';
import { DraggableMobileSlot } from '../controls/MobileControls';

export const ChaosAbilityHUD: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const chaosMode = useGameStore((s) => s.chaosMode);
  const freezeTimer = useGameStore((s) => s.freezeTimer);
  const role = useGameStore((s) => s.role);
  const inputMode = useGameStore((s) => s.inputMode);
  const assignedAbilityId = useGameStore((s) => s.assignedAbilityId);
  const abilityCooldown = useGameStore((s) => s.abilityCooldown);
  const abilityMaxCooldown = useGameStore((s) => s.abilityMaxCooldown);
  const abilityReadyFlash = useGameStore((s) => s.abilityReadyFlash);
  const sniperBlindedUntil = useGameStore((s) => s.sniperBlindedUntil);
  const chaosToast = useGameStore((s) => s.chaosToast);
  // Subscribe to timeLeft so Flashbang whiteout opacity fades smoothly every tick instead of sticking at 98%
  useGameStore((s) => s.timeLeft);

  const lastReadyRef = useRef(0);

  useEffect(() => {
    if (abilityReadyFlash > 0 && abilityReadyFlash !== lastReadyRef.current) {
      lastReadyRef.current = abilityReadyFlash;
      soundEngine.playAbilityReady();
    }
  }, [abilityReadyFlash]);

  // PC Hotkey: V (or Q for Runner) triggers Chaos Special Ability cleanly!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useGameStore.getState();
      if (!s.chaosMode || s.phase !== 'playing' || s.freezeTimer > 0) return;
      if (e.code === 'KeyV' || (s.role === 'runner' && e.code === 'KeyQ')) {
        inputState.chaosAbilityRequested = true;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (phase !== 'playing' || !chaosMode) return null;

  const now = performance.now();
  const blindRemaining = Math.max(0, (sniperBlindedUntil - now) / 1000);
  const blindOpacity =
    role === 'sniper' && blindRemaining > 0
      ? blindRemaining > 0.8
        ? 0.98
        : (blindRemaining / 0.8) * 0.98
      : 0;

  const def = assignedAbilityId ? ALL_ABILITIES[assignedAbilityId] : null;
  const rarity = def ? RARITY_COLORS[def.rarity] : RARITY_COLORS.common;
  const onCooldown = abilityCooldown > 0.05;
  const cdProgress = abilityMaxCooldown > 0 ? 1 - abilityCooldown / abilityMaxCooldown : 1;
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, cdProgress)));
  const isJustReady = now - abilityReadyFlash < 900;

  return (
    <>
      {/* Sniper Flashbang Whiteout Overlay */}
      {blindOpacity > 0.01 && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#ffffff',
            opacity: blindOpacity,
            zIndex: 32,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Smooth Animated Chaos Action Toast */}
      {chaosToast && (
        <div
          key={chaosToast.timestamp}
          className="chaos-toast-pop"
          style={{
            ...tacticalPlate,
            position: 'fixed',
            top: 64,
            left: '50%',
            zIndex: 28,
            borderLeft: `4px solid ${chaosToast.color}`,
            padding: '6px 18px',
            fontFamily: UI_FONT_DISPLAY,
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: '0.1em',
            color: '#ffffff',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {chaosToast.text}
        </div>
      )}

      {/* COMPACT TACTICAL ABILITY CHIP (Desktop ONLY — mobile uses the transparent circular ability button!) */}
      {def && freezeTimer <= 0 && inputMode !== 'touch' && (
        <div
          className="chaos-dock-in"
          style={{
            position: 'fixed',
            bottom: 16,
            right: 16,
            zIndex: 25,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 12px 6px 8px',
            background: TACTICAL_BG,
            border: `1.5px solid ${onCooldown ? 'rgba(255,255,255,0.16)' : rarity.color}`,
            borderLeft: `4px solid ${rarity.color}`,
            boxShadow: '0 4px 0 rgba(0,0,0,0.55)',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              flexShrink: 0,
              background: INK,
              border: `1.5px solid ${onCooldown ? 'rgba(255,255,255,0.2)' : rarity.color}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: onCooldown ? 0.55 : 1,
            }}
          >
            <AbilityIcon id={def.id} size={24} />
          </div>

          <div style={{ minWidth: 92 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span
                style={{
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 16,
                  fontWeight: 900,
                  letterSpacing: '0.06em',
                  color: '#ffffff',
                  lineHeight: 1,
                }}
              >
                {def.shortLabel}
              </span>
              <span
                style={{
                  fontFamily: UI_FONT_DISPLAY,
                  fontSize: 13,
                  fontWeight: 900,
                  color: onCooldown ? '#94a3b8' : rarity.color,
                }}
              >
                {onCooldown ? `${Math.ceil(abilityCooldown)}S` : '[V]'}
              </span>
            </div>

            <div
              style={{
                marginTop: 4,
                height: 3,
                width: '100%',
                background: 'rgba(255,255,255,0.12)',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.round(cdProgress * 100)}%`,
                  background: onCooldown ? '#94a3b8' : rarity.color,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Transparent Draggable Special Ability Button (Touch Mode ONLY — hides when Chaos OFF or no ability!) */}
      {def && freezeTimer <= 0 && (inputMode === 'touch' || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('touch') === '1')) && (
        <DraggableMobileSlot
          id="ability"
          size={62}
          active={!onCooldown}
          accent={rarity.color}
          disabled={onCooldown}
          ariaLabel={def.shortLabel}
          onTrigger={() => {
            if (onCooldown) return;
            soundEngine.unlock();
            haptics.uiTap();
            inputState.chaosAbilityRequested = true;
          }}
        >
          {onCooldown && (
            <svg
              width="62"
              height="62"
              viewBox="0 0 64 64"
              style={{ position: 'absolute', inset: -1.5, transform: 'rotate(-90deg)', pointerEvents: 'none' }}
            >
              <circle cx="32" cy="32" r={radius} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="3.5" />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={rarity.color}
                strokeWidth="3.5"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
          )}
          {onCooldown ? (
            <span
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: 24,
                fontWeight: 800,
                color: '#f1efe8',
              }}
            >
              {Math.ceil(abilityCooldown)}
            </span>
          ) : (
            <AbilityIcon id={def.id} size={32} />
          )}
        </DraggableMobileSlot>
      )}
    </>
  );
};
