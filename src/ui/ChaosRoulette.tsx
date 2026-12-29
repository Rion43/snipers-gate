import React, { useEffect, useMemo, useRef } from 'react';
import { useGameStore } from '../store/gameStore';
import {
  AbilityDef,
  ALL_ABILITIES,
  getAbilityPoolForRole,
  RARITY_COLORS,
} from '../game/abilities';
import { soundEngine } from '../audio/soundEngine';
import { AbilityIcon } from './AbilityIcon';

const CARD_W = 166;
const CARD_GAP = 10;
const CARD_STEP = CARD_W + CARD_GAP;
const WINNER_INDEX = 38;
const TOTAL_CARDS = 48;

function easeOutQuint(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u * u * u;
}

/**
 * 3-Stage Tactile AAA Case-Opening Roulette (5 Seconds):
 * - Stage 1 (5.0s -> 1.65s): Chunky steel-bezel CS:GO slot reel with oversized cards & emblems + brass pointer + mechanical ticks
 * - Stage 2 (1.65s -> 0.45s): Full-width cinematic unlock banner with oversized floating 126px metallic medallion & description
 * - Stage 3 (0.45s -> 0.0s): Smooth GPU glide straight into the persistent Top-Left Ability Dock
 */
export const ChaosRoulette: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const chaosMode = useGameStore((s) => s.chaosMode);
  const freezeTimer = useGameStore((s) => s.freezeTimer);
  const role = useGameStore((s) => s.role);
  const assignedAbilityId = useGameStore((s) => s.assignedAbilityId);

  const lastTickCardRef = useRef(-1);
  const lastTickAtRef = useRef(0);
  const unlockPlayedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const reel: AbilityDef[] = useMemo(() => {
    if (!assignedAbilityId || !ALL_ABILITIES[assignedAbilityId]) return [];
    const pool = getAbilityPoolForRole(role);
    const arr: AbilityDef[] = [];
    for (let i = 0; i < TOTAL_CARDS; i++) {
      if (i === WINNER_INDEX) {
        arr.push(ALL_ABILITIES[assignedAbilityId]);
      } else {
        arr.push(pool[Math.floor(Math.random() * pool.length)]);
      }
    }
    return arr;
  }, [assignedAbilityId, role]);

  useEffect(() => {
    if (freezeTimer >= 4.9) {
      lastTickCardRef.current = -1;
      unlockPlayedRef.current = false;
    }
  }, [freezeTimer]);

  const elapsed = Math.max(0, 5.0 - freezeTimer);
  const spinProgress = Math.min(1, elapsed / 3.35);
  const eased = easeOutQuint(spinProgress);
  const startOffset = 2 * CARD_STEP;
  const endOffset = WINNER_INDEX * CARD_STEP + CARD_W / 2;
  const currentCenterPx = startOffset + (endOffset - startOffset) * eased;
  const activeCardIdx = Math.floor(currentCenterPx / CARD_STEP);

  useEffect(() => {
    if (phase !== 'playing' || !chaosMode || freezeTimer <= 0 || reel.length === 0) return;
    if (activeCardIdx !== lastTickCardRef.current && activeCardIdx >= 0 && activeCardIdx <= WINNER_INDEX) {
      lastTickCardRef.current = activeCardIdx;
      const now = performance.now();
      if (now - lastTickAtRef.current >= 55) {
        lastTickAtRef.current = now;
        const pitch = 0.94 + (1 - spinProgress) * 0.16;
        soundEngine.playRouletteTick(pitch);
      }
    }

    if (spinProgress >= 1 && !unlockPlayedRef.current) {
      unlockPlayedRef.current = true;
      const win = assignedAbilityId ? ALL_ABILITIES[assignedAbilityId] : null;
      soundEngine.playAbilityUnlock(win?.rarity === 'legendary');
    }
  }, [activeCardIdx, phase, chaosMode, freezeTimer, reel.length, spinProgress, assignedAbilityId]);

  if (phase !== 'playing' || !chaosMode || freezeTimer <= 0 || reel.length === 0) return null;

  const countdownNum = Math.max(1, Math.ceil(freezeTimer));
  const winnerDef = assignedAbilityId ? ALL_ABILITIES[assignedAbilityId] : null;
  const winRarity = winnerDef ? RARITY_COLORS[winnerDef.rarity] : RARITY_COLORS.common;
  const containerWidth = containerRef.current?.clientWidth || 980;
  const translateX = containerWidth / 2 - currentCenterPx;

  const isRevealStage = freezeTimer <= 1.65 && freezeTimer > 0.45;
  const isGlideStage = freezeTimer <= 0.45;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 35,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: isGlideStage
          ? 'rgba(8, 10, 14, 0.05)'
          : 'radial-gradient(ellipse at center, rgba(12, 14, 19, 0.48) 0%, rgba(5, 7, 11, 0.78) 100%)',
        transition: 'background 0.4s ease',
        gap: 20,
      }}
    >
      {/* TOP HEADER: Tactile Arcade Countdown + Case Label */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: isGlideStage ? 0 : 1,
          transform: isGlideStage ? 'translateY(-16px)' : 'translateY(0)',
          transition: 'opacity 0.3s ease, transform 0.3s ease',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '5px 18px',
            background: '#161b24',
            borderTop: '2px solid #eab308',
            borderBottom: '2px solid #2a3140',
            borderLeft: '1px solid #2a3140',
            borderRight: '1px solid #2a3140',
            transform: 'skewX(-12deg)',
            boxShadow: '0 6px 20px rgba(0,0,0,0.65)',
            marginBottom: 8,
          }}
        >
          <span
            style={{
              transform: 'skewX(12deg)',
              fontFamily: "'Barlow Condensed', 'Impact', sans-serif",
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: '0.2em',
              color: '#facc15',
            }}
          >
            {role === 'sniper' ? 'SNIPER KASA ÇEKİLİŞİ' : 'KAOS KASA ÇEKİLİŞİ'}
          </span>
        </div>

        <div
          key={countdownNum}
          className="chaos-count-pop"
          style={{
            fontFamily: "'Barlow Condensed', 'Impact', sans-serif",
            fontSize: 'clamp(64px, 9.5vw, 96px)',
            fontWeight: 900,
            lineHeight: 0.86,
            color: countdownNum <= 2 ? '#fbbf24' : '#ffffff',
            WebkitTextStroke: '2px rgba(10, 12, 18, 0.9)',
            textShadow:
              countdownNum <= 2
                ? '0 8px 0 #92400e, 0 14px 36px rgba(245, 158, 11, 0.65)'
                : '0 7px 0 #1e293b, 0 14px 30px rgba(0, 0, 0, 0.85)',
          }}
        >
          {countdownNum}
        </div>
      </div>

      {/* STAGE 1: OVERSIZED PHYSICAL CS:GO CASE REEL */}
      {!isRevealStage && !isGlideStage && (
        <div
          style={{
            position: 'relative',
            width: '92vw',
            maxWidth: 1060,
            padding: '10px 0',
            background: 'linear-gradient(180deg, #2b3240 0%, #161b24 14%, #0f131a 86%, #262d3a 100%)',
            borderTop: '3px solid #4b5568',
            borderBottom: '4px solid #090b10',
            borderLeft: '3px solid #323a49',
            borderRight: '3px solid #323a49',
            boxShadow: '0 26px 70px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255,255,255,0.2)',
            borderRadius: 6,
          }}
        >
          {/* Top & Bottom Decorative Metallic Hazard Trim */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 5,
              background:
                'repeating-linear-gradient(-45deg, #eab308, #eab308 10px, #181c24 10px, #181c24 20px)',
              opacity: 0.85,
              borderRadius: '4px 4px 0 0',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 5,
              background:
                'repeating-linear-gradient(-45deg, #eab308, #eab308 10px, #181c24 10px, #181c24 20px)',
              opacity: 0.85,
              borderRadius: '0 0 4px 4px',
            }}
          />

          {/* Inner Recessed Slot Viewport */}
          <div
            ref={containerRef}
            style={{
              position: 'relative',
              width: '100%',
              height: 176,
              background: '#090c12',
              boxShadow: 'inset 0 14px 28px rgba(0, 0, 0, 0.9), inset 0 -14px 28px rgba(0, 0, 0, 0.9)',
              overflow: 'hidden',
            }}
          >
            {/* Deep Edge Vignettes */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(90deg, rgba(7,9,14,0.96) 0%, rgba(7,9,14,0.45) 12%, transparent 26%, transparent 74%, rgba(7,9,14,0.45) 88%, rgba(7,9,14,0.96) 100%)',
                zIndex: 5,
                pointerEvents: 'none',
              }}
            />

            {/* Subtle Glass Window Reflection */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '38%',
                background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 100%)',
                zIndex: 6,
                pointerEvents: 'none',
              }}
            />

            {/* Solid Brass/Gold Physical Center Needle + Top & Bottom Notches */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: 0,
                bottom: 0,
                width: 4,
                transform: 'translateX(-50%)',
                background: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 50%, #fef08a 100%)',
                boxShadow: '0 0 18px rgba(250, 204, 21, 0.95), 0 0 4px #ffffff',
                zIndex: 9,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: -1,
                transform: 'translateX(-50%)',
                width: 0,
                height: 0,
                borderLeft: '14px solid transparent',
                borderRight: '14px solid transparent',
                borderTop: '18px solid #facc15',
                filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.9))',
                zIndex: 10,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: -1,
                transform: 'translateX(-50%)',
                width: 0,
                height: 0,
                borderLeft: '14px solid transparent',
                borderRight: '14px solid transparent',
                borderBottom: '18px solid #facc15',
                filter: 'drop-shadow(0 -3px 6px rgba(0,0,0,0.9))',
                zIndex: 10,
              }}
            />

            {/* Scrolling Oversized Cards */}
            <div
              style={{
                position: 'absolute',
                top: 11,
                left: 0,
                height: 154,
                display: 'flex',
                gap: CARD_GAP,
                transform: `translate3d(${translateX}px, 0, 0)`,
                willChange: 'transform',
              }}
            >
              {reel.map((card, i) => {
                const rar = RARITY_COLORS[card.rarity];
                const isCenter = i === activeCardIdx;
                return (
                  <div
                    key={`${card.id}-${i}`}
                    style={{
                      width: CARD_W,
                      height: 154,
                      flexShrink: 0,
                      position: 'relative',
                      background: isCenter
                        ? `linear-gradient(180deg, #222938 0%, #141923 65%, ${rar.bg} 100%)`
                        : `linear-gradient(180deg, #1a202c 0%, #11151e 72%, ${rar.bg} 100%)`,
                      borderTop: `2px solid ${isCenter ? rar.color : 'rgba(255,255,255,0.14)'}`,
                      borderLeft: '1px solid rgba(255,255,255,0.08)',
                      borderRight: '1px solid rgba(255,255,255,0.08)',
                      borderBottom: `7px solid ${rar.color}`,
                      borderRadius: 5,
                      boxShadow: isCenter
                        ? `inset 0 0 26px ${rar.color}38, 0 0 20px ${rar.color}44`
                        : 'inset 0 2px 10px rgba(0,0,0,0.55)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 8px 9px',
                      textAlign: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Subtle Diagonal Metallic Sheen */}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background:
                          'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 42%, transparent 100%)',
                        pointerEvents: 'none',
                      }}
                    />

                    {/* Recessed Emblem Socket */}
                    <div
                      style={{
                        width: 78,
                        height: 78,
                        borderRadius: '50%',
                        background: `radial-gradient(circle, ${rar.color}28 0%, #0b0e14 78%)`,
                        border: `2px solid ${isCenter ? rar.color : 'rgba(255,255,255,0.12)'}`,
                        boxShadow: isCenter
                          ? `0 0 20px ${rar.color}66, inset 0 4px 10px rgba(0,0,0,0.8)`
                          : 'inset 0 4px 10px rgba(0,0,0,0.85)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 2,
                      }}
                    >
                      <AbilityIcon id={card.id} size={56} />
                    </div>

                    <div>
                      <div
                        style={{
                          fontFamily: "'Barlow Condensed', 'Impact', sans-serif",
                          fontSize: 19,
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          color: '#ffffff',
                          lineHeight: 1,
                          textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                        }}
                      >
                        {card.shortLabel}
                      </div>
                      <div
                        style={{
                          fontSize: 9.5,
                          fontWeight: 800,
                          letterSpacing: '0.2em',
                          color: rar.color,
                          marginTop: 3,
                        }}
                      >
                        {rar.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2 & 3: FULL-WIDTH CINEMATIC UNLOCK BANNER -> SMOOTH GLIDE TO TOP-LEFT DOCK */}
      {(isRevealStage || isGlideStage) && winnerDef && (
        <div
          className="chaos-hero-reveal"
          style={{
            position: 'relative',
            width: '100%',
            marginTop: 34,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            transition: 'transform 0.44s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.44s ease',
            transform: isGlideStage ? 'translate3d(-39vw, -36vh, 0) scale(0.28)' : 'translate3d(0, 0, 0) scale(1)',
            opacity: isGlideStage ? 0.1 : 1,
          }}
        >
          {/* Full-Width Angled Cinematic Ribbon Backing (No generic boxed AI card!) */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              padding: '28px 24px 26px',
              background: `linear-gradient(90deg, transparent 0%, rgba(12, 16, 24, 0.88) 18%, rgba(16, 21, 32, 0.96) 50%, rgba(12, 16, 24, 0.88) 82%, transparent 100%)`,
              borderTop: `3px solid ${winRarity.color}`,
              borderBottom: `3px solid ${winRarity.color}`,
              boxShadow: `0 0 80px ${winRarity.color}44, 0 22px 60px rgba(0,0,0,0.85)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            {/* Rotating Light Rays Behind Floating Medallion */}
            <div
              className="chaos-starburst"
              style={{
                position: 'absolute',
                top: -54,
                width: 240,
                height: 240,
                borderRadius: '50%',
                background: `conic-gradient(from 0deg, transparent 0deg, ${winRarity.color}44 24deg, transparent 52deg, ${winRarity.color}38 110deg, transparent 142deg, ${winRarity.color}44 215deg, transparent 250deg, ${winRarity.color}38 310deg, transparent 360deg)`,
                pointerEvents: 'none',
              }}
            />

            {/* Floating Oversized 126px Metallic Medallion */}
            <div
              style={{
                position: 'relative',
                marginTop: -66,
                marginBottom: 14,
                width: 126,
                height: 126,
                borderRadius: '50%',
                background: `radial-gradient(circle at 32% 28%, #283142 0%, #0d1118 76%)`,
                border: `4px solid ${winRarity.color}`,
                boxShadow: `0 0 42px ${winRarity.color}99, 0 14px 32px rgba(0,0,0,0.85), inset 0 4px 14px rgba(255,255,255,0.22)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AbilityIcon id={winnerDef.id} size={82} />
            </div>

            {/* Skewed Rarity Crest Pill */}
            <div
              style={{
                display: 'inline-block',
                padding: '4px 18px',
                background: winRarity.color,
                transform: 'skewX(-14deg)',
                boxShadow: `0 4px 18px ${winRarity.color}77`,
                marginBottom: 10,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  transform: 'skewX(14deg)',
                  fontFamily: "'Barlow Condensed', 'Impact', sans-serif",
                  fontSize: 13,
                  fontWeight: 900,
                  letterSpacing: '0.24em',
                  color: '#090c12',
                }}
              >
                {winRarity.label} YETENEK KAZANILDI
              </span>
            </div>

            {/* Giant Bold Game Title */}
            <div
              style={{
                fontFamily: "'Barlow Condensed', 'Impact', sans-serif",
                fontSize: 'clamp(40px, 6vw, 56px)',
                fontWeight: 900,
                letterSpacing: '0.07em',
                lineHeight: 0.94,
                color: '#ffffff',
                textShadow: `0 5px 0 rgba(0,0,0,0.85), 0 0 28px ${winRarity.color}88`,
              }}
            >
              {winnerDef.name.toUpperCase()}
            </div>

            {/* High-Contrast Description Bar */}
            <div
              style={{
                marginTop: 12,
                padding: '7px 22px',
                background: 'rgba(6, 9, 14, 0.72)',
                borderLeft: `3px solid ${winRarity.color}`,
                borderRight: `3px solid ${winRarity.color}`,
                fontSize: 16,
                fontWeight: 600,
                lineHeight: 1.4,
                color: '#f1f5f9',
                maxWidth: 520,
              }}
            >
              {winnerDef.description}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
