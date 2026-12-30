import React, { useEffect, useState } from 'react';
import { PartyMode, QualityLevel, useGameStore } from '../store/gameStore';
import { MapId } from '../game/mapData';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { useMobileLayoutStore } from '../controls/mobileLayoutStore';
import { socketClient } from '../net/socketClient';

interface MapCardSpec {
  id: MapId;
  name: string;
  shortName: string;
  thumb: string;
  fallbackBg: string;
}

const MAPS: MapCardSpec[] = [
  {
    id: 'toyroom',
    name: 'OYUNCAK ODASI',
    shortName: 'OYUNCAK',
    thumb: '/maps/toyroom.jpg?v=2',
    fallbackBg: '#1c2432',
  },
  {
    id: 'kitchen',
    name: 'MUTFAK TEZGAHI',
    shortName: 'MUTFAK',
    thumb: '/maps/kitchen.jpg?v=2',
    fallbackBg: '#26201a',
  },
  {
    id: 'pool',
    name: 'HAVUZ PARTİSİ',
    shortName: 'HAVUZ',
    thumb: '/maps/pool.jpg?v=3',
    fallbackBg: '#102836',
  },
  {
    id: 'candy',
    name: 'ŞEKER LUNAPARKI',
    shortName: 'ŞEKER',
    thumb: '/maps/candy.jpg?v=2',
    fallbackBg: '#2c1928',
  },
];

interface ModeTabSpec {
  id: PartyMode;
  shortLabel: string;
  title: string;
  subtitle: string;
  compactHint: string;
  cta: string;
  ctaBg: string;
  ctaInk: string;
}

const MODE_TABS: ModeTabSpec[] = [
  {
    id: 'sniper',
    shortLabel: 'SNIPER',
    title: 'SNIPER VS RUNNERS',
    subtitle: 'Kaçaklar kapıya ulaşmadan onları vur ya da siperden sipere koş.',
    compactHint: 'Siperden sipere koş ya da kuleden avla',
    cta: 'SNIPER OYNA',
    ctaBg: 'linear-gradient(180deg, rgba(255, 218, 74, 0.86) 0%, rgba(242, 165, 16, 0.80) 100%)',
    ctaInk: '#12100a',
  },
  {
    id: 'sumo',
    shortLabel: 'SUMO',
    title: 'MASA SUMOSU',
    subtitle: 'Parçalanan taş arenada rakiplerini it, son ayakta kalan ol.',
    compactHint: 'Rakipleri aşağı it · son kalan kazanır',
    cta: 'SUMOYA BAŞLA',
    ctaBg: 'linear-gradient(180deg, rgba(255, 128, 62, 0.86) 0%, rgba(226, 70, 26, 0.80) 100%)',
    ctaInk: '#ffffff',
  },
  {
    id: 'colorDrop',
    shortLabel: 'RENK',
    title: 'RENK DÜŞÜŞÜ',
    subtitle: 'Dev ekrandaki doğru renk ve sembole süre bitmeden koş.',
    compactHint: 'Ekrandaki doğru renk ve sembole koş',
    cta: 'ARENAYA GİR',
    ctaBg: 'linear-gradient(180deg, rgba(196, 124, 255, 0.86) 0%, rgba(138, 52, 228, 0.80) 100%)',
    ctaInk: '#ffffff',
  },
  {
    id: 'crown',
    shortLabel: 'TAÇ',
    title: 'TAÇ KAPMACA',
    subtitle: 'Altın tacı kap ve 3 katlı şatoda toplam 25 saniye elinde tut.',
    compactHint: 'Altın tacı kap · 25 saniye elinde tut',
    cta: 'TACI KAP',
    ctaBg: 'linear-gradient(180deg, rgba(255, 224, 88, 0.86) 0%, rgba(235, 170, 14, 0.80) 100%)',
    ctaInk: '#12100a',
  },
];

// True optical Apple Liquid Glass material (crisp clear refraction, zero muddy brown-grey!)
const LIQUID_GLASS: React.CSSProperties = {
  background:
    'linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(18, 22, 34, 0.28) 46%, rgba(12, 15, 24, 0.36) 100%)',
  backdropFilter: 'blur(28px) saturate(210%) brightness(1.06)',
  WebkitBackdropFilter: 'blur(28px) saturate(210%) brightness(1.06)',
  border: '1px solid rgba(255, 255, 255, 0.34)',
  boxShadow:
    '0 10px 28px rgba(0, 0, 0, 0.22), inset 0 1.5px 0 rgba(255, 255, 255, 0.56), inset 0 -1px 0 rgba(255, 255, 255, 0.14)',
};

const LIQUID_GLASS_MODAL: React.CSSProperties = {
  background:
    'linear-gradient(160deg, rgba(32, 38, 52, 0.72) 0%, rgba(14, 17, 26, 0.80) 100%)',
  backdropFilter: 'blur(38px) saturate(200%)',
  WebkitBackdropFilter: 'blur(38px) saturate(200%)',
  border: '1px solid rgba(255, 255, 255, 0.32)',
  borderRadius: 22,
  boxShadow:
    '0 28px 70px rgba(0, 0, 0, 0.56), inset 0 1.5px 0 rgba(255, 255, 255, 0.48), inset 0 -1px 0 rgba(255, 255, 255, 0.12)',
};

// Minimal bespoke crosshair-gate logo emblem
const GateEmblem = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.4))' }}>
    <circle cx="12" cy="12" r="8.5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" />
    <path d="M12 2V6.2M12 17.8V22M2 12H6.2M17.8 12H22" stroke="#ffd447" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="12" r="2.4" fill="#ffd447" />
  </svg>
);

const PencilIcon = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.72, flexShrink: 0 }}>
    <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
);

const UsersIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const ShirtIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
  </svg>
);

// Soundboard / Voice Studio equalizer + note icon (distinct from mute mic!)
const SoundStudioIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="10" x2="4" y2="14" />
    <line x1="8" y1="6" x2="8" y2="18" />
    <line x1="12" y1="3" x2="12" y2="21" />
    <line x1="16" y1="7" x2="16" y2="17" />
    <line x1="20" y1="10" x2="20" y2="14" />
  </svg>
);

const GearIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const FullscreenIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
  </svg>
);

// Luminous Apple Liquid Glass Roulette / Çarkıfelek Wheel Emblem (zero dark black bezel or spokes!)
function LiquidRouletteWheel({ active, size = 34 }: { active: boolean; size?: number }) {
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Delicate luminous white/gold pointer */}
      <svg
        width={10}
        height={7}
        viewBox="0 0 10 7"
        style={{
          position: 'absolute',
          top: -3,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 3,
          filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))',
        }}
      >
        <path d="M5 7L0.6 0.6H9.4L5 7Z" fill={active ? '#fef08a' : '#ffffff'} />
      </svg>

      {/* Smooth Translucent Liquid Glass Wheel */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        className={active ? 'lg-wheel-fast' : 'lg-wheel-idle'}
        style={{
          filter: active
            ? 'drop-shadow(0 0 10px rgba(74, 222, 128, 0.55))'
            : 'drop-shadow(0 2px 8px rgba(0, 0, 0, 0.32))',
        }}
      >
        <defs>
          <radialGradient id="lgWheelSheen" cx="34%" cy="24%" r="76%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.62)" />
            <stop offset="52%" stopColor="rgba(255,255,255,0.10)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
          </radialGradient>
        </defs>
        <path d="M24 24L24 3A21 21 0 0 1 42.2 13.5Z" fill={active ? 'rgba(74, 222, 128, 0.92)' : 'rgba(255, 107, 122, 0.88)'} />
        <path d="M24 24L42.2 13.5A21 21 0 0 1 42.2 34.5Z" fill={active ? 'rgba(250, 204, 21, 0.94)' : 'rgba(255, 212, 71, 0.92)'} />
        <path d="M24 24L42.2 34.5A21 21 0 0 1 24 45Z" fill={active ? 'rgba(34, 197, 94, 0.92)' : 'rgba(56, 189, 248, 0.88)'} />
        <path d="M24 24L24 45A21 21 0 0 1 5.8 34.5Z" fill={active ? 'rgba(134, 239, 172, 0.94)' : 'rgba(192, 132, 252, 0.88)'} />
        <path d="M24 24L5.8 34.5A21 21 0 0 1 5.8 13.5Z" fill={active ? 'rgba(16, 185, 129, 0.92)' : 'rgba(244, 114, 182, 0.88)'} />
        <path d="M24 24L5.8 13.5A21 21 0 0 1 24 3Z" fill={active ? 'rgba(52, 211, 153, 0.94)' : 'rgba(52, 211, 153, 0.88)'} />
        {/* Hairline luminous glass dividers */}
        <g stroke="rgba(255,255,255,0.52)" strokeWidth="1.1">
          <line x1="24" y1="3" x2="24" y2="45" />
          <line x1="5.8" y1="13.5" x2="42.2" y2="34.5" />
          <line x1="42.2" y1="13.5" x2="5.8" y2="34.5" />
        </g>
        {/* Translucent glass dome + delicate white specular ring */}
        <circle cx="24" cy="24" r="21" fill="url(#lgWheelSheen)" stroke="rgba(255,255,255,0.78)" strokeWidth="1.6" />
        {/* Frosted glass center jewel */}
        <circle cx="24" cy="24" r="7.5" fill="rgba(255, 255, 255, 0.86)" stroke="rgba(255,255,255,0.95)" strokeWidth="1.4" />
        <circle cx="24" cy="24" r="3" fill={active ? '#16a34a' : '#f59e0b'} />
      </svg>
    </div>
  );
}

export const MainMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const partyMode = useGameStore((s) => s.partyMode);
  const settings = useGameStore((s) => s.settings);
  const playerName = useGameStore((s) => s.playerName);
  const roomCode = useGameStore((s) => s.roomCode);
  const isHost = useGameStore((s) => s.isHost);
  const lobbyPlayers = useGameStore((s) => s.lobbyPlayers);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const chaosMode = useGameStore((s) => s.chaosMode);
  const totalRounds = useGameStore((s) => s.totalRounds);

  const [drawer, setDrawer] = useState<'none' | 'party' | 'settings'>('none');
  const [confirmReset, setConfirmReset] = useState(false);
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    if (selectedMap === 'classic') {
      useGameStore.getState().setSelectedMap('toyroom');
    }
  }, [selectedMap]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  useEffect(() => {
    if (drawer === 'none') {
      setConfirmReset(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        setDrawer('none');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [drawer]);

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const isCompact = vp.h <= 480 || vp.w <= 960;
  const isNarrow = isCompact && vp.w <= 860;

  const [joinInput, setJoinInput] = useState('');
  const [partyError, setPartyError] = useState('');

  if (phase !== 'menu' && phase !== 'lobby') return null;

  const activeTab = MODE_TABS.find((t) => t.id === partyMode) || MODE_TABS[0];
  const modalOpen = drawer !== 'none';

  const handleCreateRoom = () => {
    audioManager.unlock();
    setPartyError('');
    socketClient.createRoom(playerName, (res) => {
      if (res.ok && res.roomCode) {
        setDrawer('none');
        useGameStore.getState().enterLobby(res.roomCode, true, 'sniper');
      } else {
        setPartyError(res.error || 'Sunucuya bağlanılamadı (port 3001).');
      }
    });
  };

  const handleJoinRoom = () => {
    audioManager.unlock();
    if (joinInput.trim().length < 4) {
      setPartyError('4 haneli oda kodunu gir.');
      return;
    }
    setPartyError('');
    socketClient.joinRoom(joinInput.trim(), playerName, (res) => {
      if (res.ok && res.roomCode) {
        setDrawer('none');
        useGameStore.getState().enterLobby(res.roomCode, false, res.role || 'runner');
      } else {
        setPartyError(res.error || 'Odaya katılınamadı.');
      }
    });
  };

  const handleResetProfile = () => {
    audioManager.playSfx('ui_click', 0.5);
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    try {
      localStorage.removeItem('sg_nickname_set_v1');
      localStorage.removeItem('sg_nickname');
      localStorage.removeItem('sg_character');
      localStorage.removeItem('sg_custom');
      localStorage.removeItem('sg_mobile_layout_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background:
          'linear-gradient(180deg, rgba(10, 12, 18, 0.24) 0%, rgba(10, 12, 18, 0) 16%, rgba(10, 12, 18, 0) 76%, rgba(10, 12, 18, 0.34) 100%)',
        paddingTop: isCompact ? 'max(10px, env(safe-area-inset-top))' : 20,
        paddingBottom: isCompact ? 'max(10px, env(safe-area-inset-bottom))' : 22,
        paddingLeft: isNarrow ? 'max(12px, env(safe-area-inset-left))' : isCompact ? 'max(16px, env(safe-area-inset-left))' : 28,
        paddingRight: isNarrow ? 'max(12px, env(safe-area-inset-right))' : isCompact ? 'max(16px, env(safe-area-inset-right))' : 28,
        color: '#ffffff',
        fontFamily: "'Outfit', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
        pointerEvents: 'none',
      }}
    >
      <style>{`
        .lg-rail::-webkit-scrollbar { display: none; }
        .lg-press {
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
        }
        .lg-press:active {
          transform: scale(0.96) !important;
        }
        .lg-press:focus-visible, .lg-focus:focus-visible {
          outline: 2px solid #ffd447;
          outline-offset: 2px;
        }
        .lg-focus:focus:not(:focus-visible) {
          outline: none;
        }
        .lg-wheel-idle {
          animation: lgSpin 18s linear infinite;
        }
        .lg-wheel-fast {
          animation: lgSpin 4s linear infinite;
        }
        @keyframes lgSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Clickable Dimmed Backdrop when Party / Settings Drawer is Open */}
      {phase === 'menu' && modalOpen && (
        <div
          aria-hidden="true"
          onClick={() => setDrawer('none')}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1,
            background: 'rgba(8, 10, 16, 0.44)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            pointerEvents: 'auto',
          }}
        />
      )}

      {/* === TOP FLOATING LIQUID GLASS BAR === */}
      <header
        style={{
          position: 'relative',
          zIndex: modalOpen ? 0 : 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isNarrow ? 5 : isCompact ? 8 : 16,
          flexWrap: 'nowrap',
          flexShrink: 0,
          pointerEvents: modalOpen ? 'none' : 'auto',
        }}
      >
        {/* LEFT: Bespoke Emblem Wordmark + Editable Nickname Liquid Glass Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isNarrow ? 6 : isCompact ? 8 : 12, flexShrink: 0 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: isCompact ? 6 : 8,
              userSelect: 'none',
            }}
          >
            <GateEmblem size={isNarrow ? 17 : isCompact ? 19 : 24} />
            <div
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: isNarrow ? 16 : isCompact ? 18.5 : 26,
                letterSpacing: '-0.02em',
                lineHeight: 0.95,
                color: '#ffffff',
                textShadow: '0 3px 16px rgba(0,0,0,0.48)',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ fontWeight: 700, opacity: 0.96 }}>SNIPER&apos;S </span>
              <span style={{ fontWeight: 900, color: '#ffd447' }}>GATE</span>
            </div>
          </div>

          <label
            title="Oyuncu İsmini Düzenle"
            style={{
              ...LIQUID_GLASS,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              height: isCompact ? 38 : 40,
              padding: isCompact ? '0 10px' : '0 13px',
              borderRadius: 999,
              cursor: 'text',
            }}
          >
            <input
              className="lg-focus"
              value={playerName}
              onChange={(e) => useGameStore.getState().setPlayerName(e.target.value.toUpperCase())}
              maxLength={14}
              aria-label="Oyuncu İsmi"
              style={{
                width: isNarrow ? 44 : isCompact ? 56 : 98,
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                fontFamily: "'Outfit', sans-serif",
                fontSize: isCompact ? 11.5 : 12.5,
                fontWeight: 700,
                letterSpacing: '0.04em',
                textShadow: '0 1px 4px rgba(0,0,0,0.34)',
              }}
            />
            <PencilIcon size={12} />
          </label>
        </div>

        {/* CENTER: Apple Liquid Glass Segmented Mode Control */}
        {phase === 'menu' && (
          <nav
            role="tablist"
            aria-label="Oyun Modları"
            style={{
              ...LIQUID_GLASS,
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: 999,
              padding: 3,
              gap: 2,
              flexShrink: 0,
            }}
          >
            {MODE_TABS.map((m) => {
              const active = partyMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="lg-press"
                  onClick={() => {
                    audioManager.unlock();
                    audioManager.playSfx('ui_click', 0.5);
                    useGameStore.getState().setPartyMode(m.id);
                    setDrawer('none');
                  }}
                  style={{
                    height: isCompact ? 34 : 36,
                    padding: isNarrow ? '0 9px' : isCompact ? '0 12px' : '0 20px',
                    borderRadius: 999,
                    border: active ? '1px solid rgba(255,255,255,0.78)' : '1px solid transparent',
                    background: active
                      ? 'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(238,242,249,0.88) 100%)'
                      : 'transparent',
                    color: active ? '#0f1116' : 'rgba(255, 255, 255, 0.94)',
                    textShadow: active ? 'none' : '0 1px 4px rgba(0,0,0,0.36)',
                    boxShadow: active
                      ? '0 4px 14px rgba(0,0,0,0.2), inset 0 1px 0 #ffffff'
                      : 'none',
                    fontFamily: "'Outfit', sans-serif",
                    fontSize: isCompact ? 12 : 13,
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </nav>
        )}

        {/* RIGHT: Ergonomic 38-40px Liquid Glass Utility Buttons */}
        {phase === 'menu' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: isNarrow ? 4 : isCompact ? 5 : 8, flexShrink: 0 }}>
            <button
              type="button"
              className="lg-press"
              aria-pressed={drawer === 'party'}
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                setDrawer(drawer === 'party' ? 'none' : 'party');
              }}
              style={liquidUtilityBtn(drawer === 'party', isCompact, isNarrow, true)}
            >
              <UsersIcon size={15} />
              <span>{isCompact ? 'ODA' : 'ÖZEL ODA'}</span>
            </button>

            <button
              type="button"
              className="lg-press"
              title="Görünüm & Karakter"
              aria-label="Görünüm ve Karakter"
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                setDrawer('none');
                useGameStore.getState().setActiveModal('customize');
              }}
              style={liquidUtilityBtn(false, isCompact, isNarrow, !isCompact)}
            >
              <ShirtIcon size={16} />
              {!isCompact && <span>GÖRÜNÜM</span>}
            </button>

            <button
              type="button"
              className="lg-press"
              title="Ses Stüdyosu"
              aria-label="Ses Stüdyosu"
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                setDrawer('none');
                useGameStore.getState().setActiveModal('voiceStudio');
              }}
              style={liquidUtilityBtn(false, isCompact, isNarrow, !isCompact)}
            >
              <SoundStudioIcon size={16} />
              {!isCompact && <span>SESLER</span>}
            </button>

            <button
              type="button"
              className="lg-press"
              title="Oyun Ayarları"
              aria-label="Oyun Ayarları"
              aria-pressed={drawer === 'settings'}
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                setDrawer(drawer === 'settings' ? 'none' : 'settings');
              }}
              style={liquidUtilityBtn(drawer === 'settings', isCompact, isNarrow, !isCompact)}
            >
              <GearIcon size={16} />
              {!isCompact && <span>AYARLAR</span>}
            </button>

            <button
              type="button"
              className="lg-press"
              title="Tam Ekran"
              aria-label="Tam Ekran"
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                const docEl = document.documentElement as HTMLElement & {
                  webkitRequestFullscreen?: () => Promise<void>;
                };
                if (document.fullscreenElement) {
                  document.exitFullscreen?.().catch(() => {});
                } else if (docEl.requestFullscreen) {
                  docEl.requestFullscreen().catch(() => {});
                } else if (docEl.webkitRequestFullscreen) {
                  docEl.webkitRequestFullscreen();
                }
              }}
              style={liquidUtilityBtn(false, isCompact, isNarrow, false)}
            >
              <FullscreenIcon size={15} />
            </button>
          </div>
        )}
      </header>

      {/* === CENTER: OPEN 3D VIEWPORT + LIQUID GLASS MODALS === */}
      <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
        {/* Active Multiplayer Lobby */}
        {phase === 'lobby' && (
          <div
            role="dialog"
            aria-label="Parti Odası"
            style={{
              ...LIQUID_GLASS_MODAL,
              pointerEvents: 'auto',
              width: isCompact ? 'min(410px, 88vw)' : 430,
              maxHeight: isCompact ? 'calc(100% - 12px)' : '74vh',
              padding: isCompact ? '16px 18px' : '22px 24px',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', color: 'rgba(255,255,255,0.68)' }}>
                PARTİ ODASI
              </span>
              <span
                style={{
                  fontFamily: "'Outfit', sans-serif",
                  fontSize: isCompact ? 28 : 34,
                  fontWeight: 900,
                  letterSpacing: '0.14em',
                  lineHeight: 1,
                  color: '#ffd447',
                }}
              >
                {roomCode}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 12 }}>
              {MODE_TABS.map((m) => {
                const active = partyMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className="lg-press"
                    disabled={!isHost}
                    onClick={() => {
                      if (!isHost) return;
                      audioManager.playSfx('ui_click', 0.5);
                      useGameStore.getState().setPartyMode(m.id);
                      socketClient.setRoomMode(m.id, selectedMap, chaosMode);
                    }}
                    style={{
                      height: 36,
                      borderRadius: 10,
                      border: active ? '1px solid rgba(255,255,255,0.72)' : '1px solid rgba(255,255,255,0.16)',
                      background: active ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.08)',
                      color: active ? '#0f1116' : 'rgba(255,255,255,0.88)',
                      fontSize: 12,
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                      cursor: isHost ? 'pointer' : 'default',
                    }}
                  >
                    {m.shortLabel}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              {lobbyPlayers.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '9px 13px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#ffd447' }}>
                    {partyMode !== 'sniper' ? 'OYUNCU' : p.role === 'sniper' ? 'SNIPER' : 'KAÇAK'}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {isHost && (
                <button
                  type="button"
                  className="lg-press"
                  onClick={() => socketClient.startMatch()}
                  style={{
                    ...liquidGoldBtn,
                    flex: 1,
                    height: isCompact ? 42 : 48,
                    fontSize: isCompact ? 15 : 17,
                  }}
                >
                  MAÇI BAŞLAT
                </button>
              )}
              {partyMode === 'sniper' && (
                <button type="button" className="lg-press" onClick={() => socketClient.toggleRole()} style={liquidSubtleBtn}>
                  ROL DEĞİŞTİR
                </button>
              )}
              <button
                type="button"
                className="lg-press"
                onClick={() => {
                  socketClient.leaveRoom();
                  useGameStore.getState().returnToMenu();
                }}
                style={liquidSubtleBtn}
              >
                AYRIL
              </button>
            </div>
          </div>
        )}

        {/* Party / Settings Liquid Glass Dialog */}
        {phase === 'menu' && modalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={drawer === 'party' ? 'Özel Oda' : 'Oyun Ayarları'}
            style={{
              ...LIQUID_GLASS_MODAL,
              pointerEvents: 'auto',
              width: isCompact ? 'min(400px, 86vw)' : 420,
              maxHeight: isCompact ? 'calc(100% - 10px)' : '74vh',
              padding: isCompact ? '16px 18px' : '22px 24px',
              overflowY: 'auto',
            }}
          >
            {drawer === 'party' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={dialogTitleStyle(isCompact)}>ÖZEL ODA</span>
                  <button type="button" className="lg-press" onClick={() => setDrawer('none')} style={liquidSubtleBtn}>
                    KAPAT
                  </button>
                </div>

                <button
                  type="button"
                  className="lg-press"
                  onClick={handleCreateRoom}
                  style={{
                    ...liquidGoldBtn,
                    width: '100%',
                    height: isCompact ? 44 : 48,
                    fontSize: isCompact ? 15 : 17,
                  }}
                >
                  YENİ ODA OLUŞTUR
                </button>

                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="lg-focus"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase().slice(0, 4))}
                    placeholder="4 HANELİ KOD"
                    style={{
                      flex: 1,
                      height: 44,
                      padding: '0 14px',
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.09)',
                      border: '1px solid rgba(255,255,255,0.22)',
                      color: '#ffffff',
                      fontWeight: 800,
                      letterSpacing: '0.18em',
                    }}
                  />
                  <button
                    type="button"
                    className="lg-press"
                    onClick={handleJoinRoom}
                    style={{
                      ...liquidPearlBtn,
                      height: 44,
                      padding: '0 20px',
                      fontSize: 14.5,
                    }}
                  >
                    KATIL
                  </button>
                </div>
                {partyError && <div style={{ fontSize: 12, color: '#fca5a5', fontWeight: 600 }}>{partyError}</div>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: isCompact ? 10 : 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={dialogTitleStyle(isCompact)}>AYARLAR</span>
                  <button type="button" className="lg-press" onClick={() => setDrawer('none')} style={liquidSubtleBtn}>
                    KAPAT
                  </button>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>GRAFİK KALİTESİ</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="lg-press"
                        aria-pressed={settings.quality === q}
                        onClick={() => useGameStore.getState().updateSettings({ quality: q })}
                        style={liquidChip(settings.quality === q)}
                      >
                        {q === 'low' ? 'DÜŞÜK' : q === 'medium' ? 'ORTA' : 'YÜKSEK'}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>HASSASİYET ({settings.sensitivity.toFixed(1)}x)</span>
                  <input
                    type="range"
                    min={0.3}
                    max={2.0}
                    step={0.1}
                    value={settings.sensitivity}
                    onChange={(e) => useGameStore.getState().updateSettings({ sensitivity: parseFloat(e.target.value) })}
                    style={{ width: 132, accentColor: '#ffd447' }}
                  />
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>SES &amp; TİTREŞİM</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="lg-press"
                      aria-pressed={settings.soundEnabled}
                      onClick={() => {
                        useGameStore.getState().updateSettings({ soundEnabled: !settings.soundEnabled });
                        soundEngine.syncMute();
                        audioManager.syncMute();
                      }}
                      style={liquidChip(settings.soundEnabled)}
                    >
                      {settings.soundEnabled ? 'SES AÇIK' : 'SESSİZ'}
                    </button>
                    <button
                      type="button"
                      className="lg-press"
                      aria-pressed={settings.hapticsEnabled}
                      onClick={() => useGameStore.getState().updateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
                      style={liquidChip(settings.hapticsEnabled)}
                    >
                      TİTREŞİM
                    </button>
                  </div>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>TÜRKÇE SPİKER</span>
                  <button
                    type="button"
                    className="lg-press"
                    aria-pressed={settings.announcerEnabled}
                    onClick={() => useGameStore.getState().updateSettings({ announcerEnabled: !settings.announcerEnabled })}
                    style={liquidChip(settings.announcerEnabled)}
                  >
                    {settings.announcerEnabled ? 'AÇIK' : 'KAPALI'}
                  </button>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>RELEASE-TO-FIRE</span>
                  <button
                    type="button"
                    className="lg-press"
                    aria-pressed={settings.releaseToFire}
                    onClick={() => useGameStore.getState().updateSettings({ releaseToFire: !settings.releaseToFire })}
                    style={liquidChip(settings.releaseToFire)}
                  >
                    {settings.releaseToFire ? 'AÇIK' : 'KAPALI'}
                  </button>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>MOBİL TUŞ DÜZENİ</span>
                  <button
                    type="button"
                    className="lg-press"
                    onClick={() => {
                      audioManager.playSfx('ui_click', 0.5);
                      setDrawer('none');
                      useMobileLayoutStore.getState().setEditing(true);
                    }}
                    style={liquidChip(true)}
                  >
                    DÜZENLE
                  </button>
                </div>

                <div style={{ ...settingRow, borderTop: '1px solid rgba(255,255,255,0.16)', paddingTop: 10 }}>
                  <span style={settingTitle}>PROFİLİ SIFIRLA</span>
                  <button
                    type="button"
                    className="lg-press"
                    onClick={handleResetProfile}
                    style={{
                      ...liquidChip(false),
                      background: confirmReset ? 'rgba(220, 38, 38, 0.96)' : 'rgba(239, 68, 68, 0.72)',
                      borderColor: confirmReset ? '#fef08a' : 'rgba(255,255,255,0.3)',
                      color: '#ffffff',
                    }}
                  >
                    {confirmReset ? 'EMİN MİSİN? (ONAYLA)' : 'SIFIRLA'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* === BOTTOM DOCK: PIXEL-ALIGNED BASELINE (4 REAL MAP CARDS + LIQUID GLASS CONTROLS) === */}
      {phase === 'menu' && (
        <footer
          style={{
            position: 'relative',
            zIndex: modalOpen ? 0 : 2,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: isCompact ? 12 : 22,
            flexWrap: 'nowrap',
            flexShrink: 0,
            pointerEvents: modalOpen ? 'none' : 'auto',
          }}
        >
          {/* BOTTOM-LEFT: 4 Full-Bleed Vivid Real Map Photos (Zero Bottom Padding -> Exact Baseline Match!) */}
          <div style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden' }}>
            {partyMode === 'sniper' ? (
              <div
                className="lg-rail"
                role="radiogroup"
                aria-label="Harita Seçimi"
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: isCompact ? 8 : 11,
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'none',
                  padding: '8px 6px 0 0',
                }}
              >
                {MAPS.map((m) => {
                  const active = selectedMap === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className="lg-press"
                      onClick={() => {
                        audioManager.playSfx('ui_click', 0.5);
                        useGameStore.getState().setSelectedMap(m.id);
                      }}
                      style={{
                        position: 'relative',
                        flex: isCompact ? '0 0 auto' : '1 1 0',
                        width: isNarrow ? 98 : isCompact ? 112 : undefined,
                        minWidth: isCompact ? undefined : 132,
                        maxWidth: isCompact ? undefined : 172,
                        height: isCompact ? 68 : 92,
                        borderRadius: 15,
                        padding: 0,
                        overflow: 'hidden',
                        border: active
                          ? '2px solid rgba(255, 255, 255, 0.96)'
                          : '1px solid rgba(255, 255, 255, 0.34)',
                        background: m.fallbackBg,
                        boxShadow: active
                          ? '0 12px 28px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(255, 255, 255, 0.42), inset 0 1.5px 0 rgba(255, 255, 255, 0.72)'
                          : '0 8px 20px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.38)',
                        transform: active ? 'translateY(-3px)' : 'none',
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                        textAlign: 'left',
                      }}
                    >
                      {/* Vivid real in-game 3D map photo */}
                      <img
                        src={m.thumb}
                        alt={m.name}
                        draggable={false}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          filter: active ? 'brightness(1.06) saturate(1.14)' : 'brightness(0.90) saturate(1.06)',
                          transition: 'filter 160ms ease',
                        }}
                      />

                      {/* Restrained lower-45% gradient scrim keeping top sky & landmarks crystal clear */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background:
                            'linear-gradient(180deg, rgba(0,0,0,0) 46%, rgba(0,0,0,0.36) 72%, rgba(0,0,0,0.82) 100%)',
                          pointerEvents: 'none',
                        }}
                      />

                      {/* Top optical glass refraction rim */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 14,
                          boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.48)',
                          pointerEvents: 'none',
                        }}
                      />

                      {/* Clean Outfit Map Title */}
                      <div
                        style={{
                          position: 'absolute',
                          left: isCompact ? 9 : 11,
                          right: isCompact ? 8 : 10,
                          bottom: isCompact ? 7 : 9,
                          fontFamily: "'Outfit', sans-serif",
                          fontSize: isCompact ? 12.5 : 14.5,
                          fontWeight: 800,
                          letterSpacing: '0.02em',
                          lineHeight: 1.05,
                          color: '#ffffff',
                          textShadow: '0 2px 8px rgba(0,0,0,0.92)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {isCompact ? m.shortName : m.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Apple Liquid Glass Mode Info Card (Always shows concise rule hint on mobile!) */
              <div
                style={{
                  ...LIQUID_GLASS,
                  display: 'inline-flex',
                  flexDirection: 'column',
                  gap: isCompact ? 6 : 9,
                  padding: isCompact ? '11px 16px' : '16px 20px',
                  borderRadius: 18,
                  maxWidth: isCompact ? 340 : 430,
                }}
              >
                <div
                  style={{
                    fontFamily: "'Outfit', sans-serif",
                    fontSize: isCompact ? 19 : 25,
                    fontWeight: 900,
                    letterSpacing: '-0.01em',
                    lineHeight: 1,
                    color: '#ffffff',
                  }}
                >
                  {activeTab.title}
                </div>

                <div style={{ fontSize: isCompact ? 11.5 : 13, color: 'rgba(255, 255, 255, 0.86)', lineHeight: 1.35, fontWeight: 500 }}>
                  {isCompact ? activeTab.compactHint : activeTab.subtitle}
                </div>

                {partyMode !== 'crown' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.75)', letterSpacing: '0.07em', marginRight: 2 }}>
                      RAUND
                    </span>
                    {[1, 3, 5].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className="lg-press"
                        aria-pressed={totalRounds === r}
                        onClick={() => {
                          audioManager.playSfx('ui_click', 0.45);
                          useGameStore.getState().setTotalRounds(r);
                        }}
                        style={{
                          ...liquidChip(totalRounds === r),
                          minWidth: 40,
                          height: 34,
                          borderRadius: 999,
                          fontSize: 13,
                        }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* BOTTOM-RIGHT: BIG Liquid Glass KAOS RULETİ + Luminous Liquid Glass Play Buttons */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              gap: isCompact ? 8 : 10,
              flexShrink: 0,
              width: partyMode === 'sniper' ? (isNarrow ? 240 : isCompact ? 268 : 344) : undefined,
            }}
          >
            {partyMode === 'sniper' ? (
              <>
                {/* BIG Optical Liquid Glass KAOS RULETİ Switch with Pegged Wheel + Micro Subtitle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={chaosMode}
                  className="lg-press"
                  onClick={() => {
                    audioManager.playSfx('ui_toggle', 0.65);
                    useGameStore.getState().setChaosMode(!chaosMode);
                  }}
                  style={{
                    ...(chaosMode
                      ? {
                          background: 'linear-gradient(155deg, rgba(74, 222, 128, 0.56) 0%, rgba(22, 163, 74, 0.66) 100%)',
                          backdropFilter: 'blur(28px) saturate(210%)',
                          WebkitBackdropFilter: 'blur(28px) saturate(210%)',
                          border: '1px solid rgba(255, 255, 255, 0.5)',
                          boxShadow:
                            '0 12px 28px rgba(22, 163, 74, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.62)',
                        }
                      : LIQUID_GLASS),
                    width: '100%',
                    height: isCompact ? 50 : 58,
                    padding: isCompact ? '0 13px' : '0 18px',
                    borderRadius: 16,
                    color: '#ffffff',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <LiquidRouletteWheel active={chaosMode} size={isCompact ? 32 : 38} />
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.12, minWidth: 0 }}>
                      <span
                        style={{
                          fontFamily: "'Outfit', sans-serif",
                          fontSize: isCompact ? 14.5 : 17,
                          fontWeight: 800,
                          letterSpacing: '0.01em',
                          textShadow: '0 1px 4px rgba(0,0,0,0.36)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        KAOS RULETİ
                      </span>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          color: 'rgba(255,255,255,0.9)',
                          textShadow: '0 1px 4px rgba(0,0,0,0.42)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isCompact ? 'Rastgele maç kuralı' : 'Her maç sürpriz kaos kuralı'}
                      </span>
                    </span>
                  </span>

                  {/* Native iOS-style Liquid Toggle Switch */}
                  <span
                    style={{
                      width: 44,
                      height: 25,
                      borderRadius: 999,
                      padding: 2.5,
                      background: chaosMode ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.20)',
                      border: '1px solid rgba(255,255,255,0.36)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: chaosMode ? 'flex-end' : 'flex-start',
                      transition: 'all 160ms ease',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        width: 19,
                        height: 19,
                        borderRadius: '50%',
                        background: '#ffffff',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                      }}
                    />
                  </span>
                </button>

                {/* Translucent Luminous Liquid Glass Dual Play Buttons */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: isCompact ? 9 : 11 }}>
                  <button
                    type="button"
                    className="lg-press"
                    onClick={() => {
                      audioManager.unlock();
                      audioManager.playSfx('ui_click', 0.65);
                      useGameStore.getState().startSoloMatch('runner_solo');
                    }}
                    style={{
                      ...liquidPearlBtn,
                      height: isCompact ? 48 : 56,
                      padding: '0 10px',
                      fontSize: isNarrow ? 13.5 : isCompact ? 14.5 : 16.5,
                    }}
                  >
                    KAÇAK OYNA
                  </button>

                  <button
                    type="button"
                    className="lg-press"
                    onClick={() => {
                      audioManager.unlock();
                      audioManager.playSfx('ui_click', 0.65);
                      useGameStore.getState().startSoloMatch('sniper_solo');
                    }}
                    style={{
                      ...liquidGoldBtn,
                      height: isCompact ? 48 : 56,
                      padding: '0 10px',
                      fontSize: isNarrow ? 13.5 : isCompact ? 14.5 : 16.5,
                    }}
                  >
                    SNIPER OYNA
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="lg-press"
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playSfx('countdown_go', 0.55);
                  useGameStore.getState().startPartyMode(partyMode);
                }}
                style={{
                  borderRadius: 16,
                  border: '1px solid rgba(255,255,255,0.52)',
                  background: activeTab.ctaBg,
                  backdropFilter: 'blur(26px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(26px) saturate(200%)',
                  color: activeTab.ctaInk,
                  boxShadow:
                    '0 12px 30px rgba(0,0,0,0.3), inset 0 1.5px 0 rgba(255,255,255,0.74), inset 0 -1px 0 rgba(0,0,0,0.1)',
                  fontFamily: "'Outfit', sans-serif",
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                  minWidth: isCompact ? 182 : 240,
                  height: isCompact ? 54 : 62,
                  padding: isCompact ? '0 26px' : '0 36px',
                  fontSize: isCompact ? 18 : 22,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {activeTab.cta}
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
};

function liquidUtilityBtn(active: boolean, isCompact: boolean, isNarrow: boolean, withLabel: boolean): React.CSSProperties {
  const h = isCompact ? 38 : 40;
  return {
    ...(active
      ? {
          background: 'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(238,242,249,0.88) 100%)',
          backdropFilter: 'blur(26px)',
          WebkitBackdropFilter: 'blur(26px)',
          border: '1px solid rgba(255,255,255,0.78)',
          boxShadow: '0 6px 20px rgba(0,0,0,0.22), inset 0 1.5px 0 #ffffff',
        }
      : LIQUID_GLASS),
    height: h,
    minWidth: withLabel ? undefined : h,
    padding: withLabel ? (isNarrow ? '0 10px' : isCompact ? '0 11px' : '0 14px') : 0,
    borderRadius: 999,
    color: active ? '#0f1116' : 'rgba(255, 255, 255, 0.96)',
    fontFamily: "'Outfit', sans-serif",
    fontSize: isCompact ? 11.5 : 12.5,
    fontWeight: 700,
    letterSpacing: '0.04em',
    cursor: 'pointer',
    touchAction: 'manipulation',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    whiteSpace: 'nowrap',
  };
}

function dialogTitleStyle(isCompact: boolean): React.CSSProperties {
  return {
    fontFamily: "'Outfit', sans-serif",
    fontSize: isCompact ? 19 : 22,
    fontWeight: 800,
    letterSpacing: '0.01em',
    color: '#ffffff',
  };
}

const liquidGoldBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 15,
  border: '1px solid rgba(255, 255, 255, 0.56)',
  background: 'linear-gradient(160deg, rgba(255, 224, 92, 0.86) 0%, rgba(242, 165, 14, 0.80) 100%)',
  backdropFilter: 'blur(26px) saturate(210%)',
  WebkitBackdropFilter: 'blur(26px) saturate(210%)',
  color: '#12100a',
  fontFamily: "'Outfit', sans-serif",
  fontWeight: 800,
  letterSpacing: '0.02em',
  cursor: 'pointer',
  touchAction: 'manipulation',
  whiteSpace: 'nowrap',
  boxShadow:
    '0 10px 26px rgba(245, 180, 0, 0.24), inset 0 1.5px 0 rgba(255,255,255,0.78), inset 0 -1px 0 rgba(0,0,0,0.1)',
};

const liquidPearlBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 15,
  border: '1px solid rgba(255, 255, 255, 0.72)',
  background: 'linear-gradient(160deg, rgba(255, 255, 255, 0.80) 0%, rgba(232, 238, 248, 0.68) 100%)',
  backdropFilter: 'blur(26px) saturate(210%)',
  WebkitBackdropFilter: 'blur(26px) saturate(210%)',
  color: '#0f1116',
  fontFamily: "'Outfit', sans-serif",
  fontWeight: 800,
  letterSpacing: '0.02em',
  cursor: 'pointer',
  touchAction: 'manipulation',
  whiteSpace: 'nowrap',
  boxShadow:
    '0 10px 26px rgba(0, 0, 0, 0.22), inset 0 1.5px 0 rgba(255,255,255,0.92), inset 0 -1px 0 rgba(0,0,0,0.08)',
};

const liquidSubtleBtn: React.CSSProperties = {
  height: 36,
  padding: '0 14px',
  borderRadius: 999,
  border: '1px solid rgba(255,255,255,0.24)',
  background: 'rgba(255,255,255,0.12)',
  color: '#ffffff',
  fontFamily: "'Outfit', sans-serif",
  fontSize: 11.5,
  fontWeight: 700,
  letterSpacing: '0.05em',
  cursor: 'pointer',
  touchAction: 'manipulation',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const settingRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
};

const settingTitle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.03em',
  color: 'rgba(255,255,255,0.86)',
};

function liquidChip(active: boolean): React.CSSProperties {
  return {
    height: 34,
    padding: '0 12px',
    borderRadius: 999,
    border: active ? '1px solid rgba(255,255,255,0.72)' : '1px solid rgba(255,255,255,0.2)',
    background: active ? 'rgba(255,255,255,0.94)' : 'rgba(255,255,255,0.10)',
    color: active ? '#0f1116' : 'rgba(255,255,255,0.92)',
    fontFamily: "'Outfit', sans-serif",
    fontSize: 11.5,
    fontWeight: 700,
    letterSpacing: '0.04em',
    cursor: 'pointer',
    touchAction: 'manipulation',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
}
