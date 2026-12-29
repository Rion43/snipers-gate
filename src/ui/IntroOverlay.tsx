import React, { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import { audioManager } from '../audio/AudioManager';
import { CREAM, INK, TACTICAL_BG, UI_FONT_ARCADE, UI_FONT_BODY, UI_FONT_DISPLAY } from './uiTheme';

const MODE_TITLES = {
  sniper: {
    classic: {
      badge: 'SNIPER VS RUNNERS',
      title: 'KLASİK ARENA',
      goalRunner: "Sniper'ın lazerinden saklan, siperleri kullan ve Güvenli Kapı'ya ulaş!",
      goalSniper: "Kaçanlar Güvenli Kapı'ya ulaşmadan hepsini kuleden avla!",
      accent: '#f5b82e',
    },
    toyroom: {
      badge: 'SNIPER VS RUNNERS',
      title: 'OYUNCAK ODASI',
      goalRunner: 'Dev oyuncakların ve trenin arkasına saklan, Güvenli Kapı’ya koş!',
      goalSniper: 'Oyuncakların arasında saklanan tüm kaçakları kuleden avla!',
      accent: '#38bdf8',
    },
    kitchen: {
      badge: 'SNIPER VS RUNNERS',
      title: 'DEV MUTFAK',
      goalRunner: 'Buhar bulutlarını ve mutfak siperlerini kullanıp Kiler Kapısı’na ulaş!',
      goalSniper: 'Tezgah boyunca ilerleyen kaçakları Kiler Kapısı’ndan önce durdur!',
      accent: '#22c55e',
    },
    pool: {
      badge: 'SNIPER VS RUNNERS',
      title: 'YAZ HAVUZU',
      goalRunner: 'Fıskiyelere dikkat et, havuz siperlerinden geçip Güvenli Kapı’ya ulaş!',
      goalSniper: 'Havuz parkurunda koşan kaçakları tek tek indir!',
      accent: '#06b6d4',
    },
    candy: {
      badge: 'SNIPER VS RUNNERS',
      title: 'ŞEKER LUNAPARKI',
      goalRunner: 'Trambolinleri ve şeker siperlerini kullanarak kaleye ulaş!',
      goalSniper: 'Şeker parkurunda zıplayan kaçakları kule tepesinden vur!',
      accent: '#ec4899',
    },
  },
  sumo: {
    badge: 'PARTİ MODU',
    title: 'DEV MASA SUMOSU',
    goal: 'Rakipleri parçalanan 88 bloklu ringden aşağı it — son ayakta kalan kazanır!',
    accent: '#f97316',
  },
  colorDrop: {
    badge: 'PARTİ MODU',
    title: 'RENK & SEMBOL DÜŞÜŞÜ',
    goal: 'Dev ekrandaki renk veya sembole koş! Süre bitince yanlış kareler aşağı düşer.',
    accent: '#a855f7',
  },
  crown: {
    badge: 'YENİ PARTİ MODU',
    title: 'TAÇ KAPMACA',
    goal: 'Merkezdeki Altın Tacı kap ve 25 saniye elinde tut! Rakiplere vurarak tacı düşür.',
    accent: '#facc15',
  },
};

export const IntroOverlay: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const introTimer = useGameStore((s) => s.introTimer);
  const partyMode = useGameStore((s) => s.partyMode);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const role = useGameStore((s) => s.role);

  useEffect(() => {
    if (phase !== 'intro') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        audioManager.playSfx('countdown_go', 0.6);
        useGameStore.getState().finishIntro();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [phase]);

  if (phase !== 'intro') return null;

  const isArcade = partyMode === 'sumo' || partyMode === 'colorDrop' || partyMode === 'crown';
  const countSec = Math.max(1, Math.min(5, Math.ceil(introTimer)));
  const progressPct = Math.max(0, Math.min(100, (introTimer / 5.0) * 100));

  let badge = '';
  let title = '';
  let goal = '';
  let accent = '#f97316';

  if (partyMode === 'sumo') {
    badge = MODE_TITLES.sumo.badge;
    title = MODE_TITLES.sumo.title;
    goal = MODE_TITLES.sumo.goal;
    accent = MODE_TITLES.sumo.accent;
  } else if (partyMode === 'colorDrop') {
    badge = MODE_TITLES.colorDrop.badge;
    title = MODE_TITLES.colorDrop.title;
    goal = MODE_TITLES.colorDrop.goal;
    accent = MODE_TITLES.colorDrop.accent;
  } else if (partyMode === 'crown') {
    badge = MODE_TITLES.crown.badge;
    title = MODE_TITLES.crown.title;
    goal = MODE_TITLES.crown.goal;
    accent = MODE_TITLES.crown.accent;
  } else {
    const m = MODE_TITLES.sniper[selectedMap];
    badge = m.badge;
    title = m.title;
    goal = role === 'sniper' ? m.goalSniper : m.goalRunner;
    accent = m.accent;
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 36,
        pointerEvents: 'none',
        fontFamily: isArcade ? UI_FONT_ARCADE : UI_FONT_DISPLAY,
      }}
    >
      {/* Top-Right Compact Skip Sticker */}
      <button
        onClick={() => {
          audioManager.playSfx('countdown_go', 0.6);
          useGameStore.getState().finishIntro();
        }}
        style={{
          position: 'absolute',
          top: 16,
          right: 18,
          pointerEvents: 'auto',
          padding: '7px 14px',
          background: isArcade ? CREAM : TACTICAL_BG,
          color: isArcade ? INK : '#f8fafc',
          border: isArcade ? `3px solid ${INK}` : '1px solid rgba(255,255,255,0.22)',
          borderRadius: isArcade ? 10 : 0,
          boxShadow: isArcade ? `0 4px 0 ${INK}` : '0 3px 0 rgba(0,0,0,0.55)',
          transform: isArcade ? 'skewX(-5deg)' : 'none',
          fontFamily: isArcade ? UI_FONT_ARCADE : UI_FONT_DISPLAY,
          fontSize: 12,
          fontWeight: 900,
          letterSpacing: '0.1em',
          cursor: 'pointer',
        }}
      >
        <span style={{ display: 'inline-block', transform: isArcade ? 'skewX(5deg)' : 'none' }}>
          ATLA [SPACE]
        </span>
      </button>

      {/* CENTER-SCREEN RIBBON: Flex-Centered Wrapper so CSS transform animation NEVER offsets it! */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 20px',
        }}
      >
        <div
          className="chaos-hero-reveal"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 10,
            width: 'min(580px, 92vw)',
          }}
        >
        {/* Accent Mode Tag */}
        <div
          style={{
            background: accent,
            color: INK,
            border: `3px solid ${INK}`,
            boxShadow: `0 4px 0 ${INK}`,
            transform: 'skewX(-6deg)',
            padding: '4px 16px',
            fontFamily: UI_FONT_ARCADE,
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: '0.14em',
          }}
        >
          <span style={{ display: 'inline-block', transform: 'skewX(6deg)' }}>{badge}</span>
        </div>

        {/* Main Opaque Skewed Map Title Ribbon */}
        <div
          style={{
            background: isArcade ? CREAM : TACTICAL_BG,
            color: isArcade ? INK : '#ffffff',
            border: `3.5px solid ${INK}`,
            borderLeft: isArcade ? `3.5px solid ${INK}` : `6px solid ${accent}`,
            boxShadow: `0 7px 0 ${INK}`,
            transform: 'skewX(-6deg)',
            padding: '10px 28px',
          }}
        >
          <div
            style={{
              transform: 'skewX(6deg)',
              fontFamily: UI_FONT_DISPLAY,
              fontSize: 'clamp(40px, 6.8vw, 66px)',
              fontWeight: 900,
              letterSpacing: '0.04em',
              lineHeight: 0.94,
            }}
          >
            {title}
          </div>
        </div>

        {/* Crisp White Game Objective right underneath Map Name */}
        <div
          style={{
            fontFamily: UI_FONT_BODY,
            fontSize: 'clamp(14px, 2.2vw, 18px)',
            fontWeight: 800,
            color: '#ffffff',
            lineHeight: 1.35,
            maxWidth: 500,
            textShadow: `0 2px 0 ${INK}, 0 0 12px rgba(0,0,0,0.85)`,
            marginTop: 2,
          }}
        >
          {goal}
        </div>

        {/* Animated 5-4-3-2-1 Center Countdown + Smooth Progress Strip */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <div
            key={countSec}
            className="chaos-count-pop"
            style={{
              fontFamily: UI_FONT_DISPLAY,
              fontSize: 'clamp(74px, 12vw, 114px)',
              fontWeight: 900,
              lineHeight: 0.88,
              color: countSec <= 2 ? '#facc15' : '#ffffff',
              WebkitTextStroke: `4px ${INK}`,
              textShadow: `0 7px 0 ${INK}`,
            }}
          >
            {countSec}
          </div>

          <div
            style={{
              width: 190,
              height: 8,
              background: '#181C24',
              border: `2.5px solid ${INK}`,
              boxShadow: `0 3px 0 ${INK}`,
              transform: 'skewX(-8deg)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                background: countSec <= 2 ? '#facc15' : accent,
                transition: 'width 0.1s linear',
              }}
            />
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
