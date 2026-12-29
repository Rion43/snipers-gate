import React, { useEffect, useState } from 'react';
import { PartyMode, QualityLevel, useGameStore } from '../store/gameStore';
import { MapId } from '../game/mapData';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { useMobileLayoutStore } from '../controls/mobileLayoutStore';
import { socketClient } from '../net/socketClient';

const MAPS: { id: MapId; name: string; tag: string; accent: string; grad: string }[] = [
  { id: 'toyroom', name: 'OYUNCAK ODASI', tag: '100m · Gündüz', accent: '#38bdf8', grad: 'linear-gradient(135deg, #0284c7, #38bdf8)' },
  { id: 'kitchen', name: 'MUTFAK TEZGAHI', tag: '105m · Gündüz', accent: '#22c55e', grad: 'linear-gradient(135deg, #15803d, #4ade80)' },
  { id: 'pool', name: 'HAVUZ PARTİSİ', tag: '105m · Yaz', accent: '#06b6d4', grad: 'linear-gradient(135deg, #0e7490, #22d3ee)' },
  { id: 'candy', name: 'ŞEKER LUNAPARKI', tag: '105m · Tatlı', accent: '#ec4899', grad: 'linear-gradient(135deg, #be185d, #f472b6)' },
  { id: 'classic', name: 'KLASİK ARENA', tag: 'Gece · Yağmur', accent: '#f59e0b', grad: 'linear-gradient(135deg, #b45309, #fbbf24)' },
];

const MODE_TABS: { id: PartyMode; label: string; accent: string; badge: string }[] = [
  { id: 'sniper', label: 'SNIPER VS RUNNERS', accent: '#38bdf8', badge: '5 HARİTA' },
  { id: 'sumo', label: 'MASA SUMOSU', accent: '#f97316', badge: 'PARTİ' },
  { id: 'colorDrop', label: 'RENK DÜŞÜŞÜ', accent: '#a855f7', badge: 'PARTİ' },
  { id: 'crown', label: 'TAÇ KAPMACA', accent: '#facc15', badge: 'YENİ' },
];

function ChaosRouletteWheelIcon({ active }: { active: boolean }) {
  return (
    <svg width="52" height="52" viewBox="0 0 56 56" fill="none" style={{ flexShrink: 0 }}>
      {/* Top Pointer Triangle */}
      <path d="M28 2L33 10H23L28 2Z" fill={active ? '#bbf7d0' : '#facc15'} />
      {/* Outer Wheel Rim */}
      <circle
        cx="28"
        cy="31"
        r="21"
        fill={active ? '#14532d' : '#1e293b'}
        stroke={active ? '#4ade80' : '#64748b'}
        strokeWidth="3"
      />
      {/* 6 Colorful Roulette Pie Slices */}
      <path d="M28 31L28 12A19 19 0 0 1 44.5 21.5Z" fill={active ? '#22c55e' : '#38bdf8'} opacity="0.9" />
      <path d="M28 31L44.5 21.5A19 19 0 0 1 44.5 40.5Z" fill={active ? '#16a34a' : '#a855f7'} opacity="0.9" />
      <path d="M28 31L44.5 40.5A19 19 0 0 1 28 50Z" fill={active ? '#4ade80' : '#ec4899'} opacity="0.9" />
      <path d="M28 31L28 50A19 19 0 0 1 11.5 40.5Z" fill={active ? '#15803d' : '#f59e0b'} opacity="0.9" />
      <path d="M28 31L11.5 40.5A19 19 0 0 1 11.5 21.5Z" fill={active ? '#22c55e' : '#ef4444'} opacity="0.9" />
      <path d="M28 31L11.5 21.5A19 19 0 0 1 28 12Z" fill={active ? '#86efac' : '#6366f1'} opacity="0.9" />
      {/* Center Dark Medallion with Bold Mystery "?" */}
      <circle cx="28" cy="31" r="11.5" fill="#090d16" stroke={active ? '#86efac' : '#f8fafc'} strokeWidth="2.2" />
      <text
        x="28"
        y="36.5"
        textAnchor="middle"
        fill={active ? '#4ade80' : '#facc15'}
        fontFamily="Rubik, sans-serif"
        fontWeight="900"
        fontSize="16"
      >
        ?
      </text>
    </svg>
  );
}

export const MainMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const partyMode = useGameStore((s) => s.partyMode);
  const settings = useGameStore((s) => s.settings);
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const roomCode = useGameStore((s) => s.roomCode);
  const isHost = useGameStore((s) => s.isHost);
  const lobbyPlayers = useGameStore((s) => s.lobbyPlayers);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const chaosMode = useGameStore((s) => s.chaosMode);
  const totalRounds = useGameStore((s) => s.totalRounds);

  const [drawer, setDrawer] = useState<'none' | 'party' | 'settings'>('none');
  const [isCompact, setIsCompact] = useState(
    typeof window !== 'undefined' && (window.innerHeight <= 480 || window.innerWidth <= 940)
  );

  useEffect(() => {
    const onResize = () => {
      setIsCompact(window.innerHeight <= 480 || window.innerWidth <= 940);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  const [joinInput, setJoinInput] = useState('');
  const [partyError, setPartyError] = useState('');

  if (phase !== 'menu' && phase !== 'lobby') return null;

  const activeModeTab = MODE_TABS.find((t) => t.id === partyMode) || MODE_TABS[0];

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

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 30,
        // Light cinematic vignette leaving the live 3D stage bright & open!
        background:
          'linear-gradient(180deg, rgba(7, 10, 18, 0.58) 0%, rgba(7, 10, 18, 0.04) 24%, rgba(7, 10, 18, 0.08) 68%, rgba(7, 10, 18, 0.68) 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        paddingTop: isCompact ? 'max(2px, env(safe-area-inset-top))' : 'clamp(10px, 2vh, 22px)',
        paddingBottom: isCompact ? 'max(8px, env(safe-area-inset-bottom))' : 'clamp(10px, 2vh, 22px)',
        paddingLeft: isCompact ? 'max(14px, env(safe-area-inset-left))' : 'clamp(16px, 2.5vw, 32px)',
        paddingRight: isCompact ? 'max(14px, env(safe-area-inset-right))' : 'clamp(16px, 2.5vw, 32px)',
        color: '#f8fafc',
        fontFamily: "'Rubik', 'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      {/* === TOP FLOATING BAR: Brand + 4 Clean Mode Pills + Utility Buttons === */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isCompact ? 6 : 14,
          flexWrap: isCompact ? 'nowrap' : 'wrap',
        }}
      >
        {/* Brand + Compact Profile Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 6 : 14, flexShrink: 0 }}>
          <div
            style={{
              fontFamily: "'Barlow Condensed', 'Impact', sans-serif",
              fontSize: isCompact ? 18 : 'clamp(26px, 3.2vw, 36px)',
              fontWeight: 900,
              letterSpacing: '0.05em',
              lineHeight: 1,
              textShadow: '0 4px 18px rgba(0,0,0,0.65)',
              whiteSpace: 'nowrap',
            }}
          >
            SNIPER&apos;S <span style={{ color: '#facc15' }}>GATE</span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: isCompact ? 5 : 8,
              padding: isCompact ? '3px 8px' : '5px 12px',
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            <span
              style={{
                width: isCompact ? 7 : 10,
                height: isCompact ? 7 : 10,
                borderRadius: '50%',
                background: customization.color === '#ffffff' ? '#38bdf8' : customization.color,
                boxShadow: `0 0 8px ${customization.color === '#ffffff' ? '#38bdf8' : customization.color}`,
              }}
            />
            <input
              value={playerName}
              onChange={(e) => useGameStore.getState().setPlayerName(e.target.value.toUpperCase())}
              maxLength={16}
              aria-label="Oyuncu İsmi"
              style={{
                width: isCompact ? 66 : 112,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#f8fafc',
                fontSize: isCompact ? 10 : 12,
                fontWeight: 800,
                letterSpacing: '0.06em',
              }}
            />
          </div>
        </div>

        {/* Center 4-Mode Pill Switcher */}
        {phase === 'menu' && (
          <div
            style={{
              display: 'inline-flex',
              padding: isCompact ? 2 : 4,
              borderRadius: 999,
              background: 'rgba(10, 15, 28, 0.78)',
              backdropFilter: 'blur(14px)',
              border: '1px solid rgba(255,255,255,0.14)',
              boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
              gap: isCompact ? 2 : 4,
            }}
          >
            {MODE_TABS.map((m) => {
              const active = partyMode === m.id;
              const shortLabel =
                m.id === 'sniper' ? 'SNIPER' : m.id === 'sumo' ? 'SUMO' : m.id === 'colorDrop' ? 'RENK' : 'TAÇ';
              return (
                <button
                  key={m.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    audioManager.unlock();
                    audioManager.playSfx('ui_click', 0.55);
                    useGameStore.getState().setPartyMode(m.id);
                    setDrawer('none');
                  }}
                  onClick={() => {
                    useGameStore.getState().setPartyMode(m.id);
                    setDrawer('none');
                  }}
                  style={{
                    padding: isCompact ? '12px 16px' : '10px 20px',
                    minHeight: 42,
                    borderRadius: 999,
                    border: 'none',
                    background: active ? m.accent : 'transparent',
                    color: active ? '#090d16' : 'rgba(248,250,252,0.88)',
                    fontSize: isCompact ? 12.5 : 13,
                    fontWeight: 900,
                    letterSpacing: isCompact ? '0.04em' : '0.08em',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    position: 'relative',
                    zIndex: 5,
                    transition: 'all 0.15s ease',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>{isCompact ? shortLabel : m.label}</span>
                  {!isCompact && (
                    <span
                      style={{
                        fontSize: 9,
                        padding: '2px 6px',
                        borderRadius: 999,
                        background: active ? 'rgba(9,13,22,0.2)' : 'rgba(255,255,255,0.1)',
                        color: active ? '#090d16' : m.accent,
                      }}
                    >
                      {m.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Right Clean Utility Pills */}
        {phase === 'menu' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 4 : 8, flexShrink: 0 }}>
            <button
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                setDrawer(drawer === 'party' ? 'none' : 'party');
              }}
              style={{
                ...utilityPillStyle(drawer === 'party', '#38bdf8'),
                ...(isCompact ? { padding: '8px 10px', minHeight: 34, fontSize: 10.5, touchAction: 'manipulation' } : {}),
              }}
            >
              {isCompact ? 'ODA' : 'ÖZEL ODA'}
            </button>
            <button
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                useGameStore.getState().setActiveModal('customize');
              }}
              style={{
                ...utilityPillStyle(false, '#facc15'),
                ...(isCompact ? { padding: '8px 10px', minHeight: 34, fontSize: 10.5, touchAction: 'manipulation' } : {}),
              }}
            >
              GÖRÜNÜM
            </button>
            <button
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                useGameStore.getState().setActiveModal('voiceStudio');
              }}
              style={{
                ...utilityPillStyle(false, '#fb7185'),
                ...(isCompact ? { padding: '8px 10px', minHeight: 34, fontSize: 10.5, touchAction: 'manipulation' } : {}),
              }}
            >
              SES
            </button>
            <button
              onClick={() => {
                audioManager.unlock();
                audioManager.playSfx('ui_click', 0.5);
                setDrawer(drawer === 'settings' ? 'none' : 'settings');
              }}
              style={{
                ...utilityPillStyle(drawer === 'settings', '#cbd5e1'),
                ...(isCompact ? { padding: '8px 10px', minHeight: 34, fontSize: 10.5, touchAction: 'manipulation' } : {}),
              }}
            >
              AYARLAR
            </button>
            <button
              title="Tam Ekran"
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
                } else {
                  window.scrollTo(0, 1);
                  alert('iPhone Safari tam ekran için: Alt menüden Paylaş → "Ana Ekrana Ekle" yapıp oradan aç!');
                }
              }}
              style={{
                ...utilityPillStyle(false, '#34d399'),
                ...(isCompact ? { padding: '5px 7px', fontSize: 10.5 } : { padding: '8px 11px' }),
              }}
            >
              ⛶
            </button>
          </div>
        )}
      </header>

      {/* === CENTER AREA: Clean Lobby OR Floating Side Drawer (Party / Settings) === */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', pointerEvents: 'none' }}>
        {/* Active Multiplayer Room Lobby */}
        {phase === 'lobby' && (
          <div style={{ ...glassPanelStyle, pointerEvents: 'auto', width: 'min(420px, 92vw)', maxHeight: '76vh', overflowY: 'auto' }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.2em', color: '#facc15' }}>
              AKTİF PARTİ ODASI
            </div>
            <div
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: 48,
                fontWeight: 900,
                letterSpacing: '0.2em',
                lineHeight: 1.05,
                margin: '4px 0 12px',
              }}
            >
              {roomCode}
            </div>
            {/* 4-Mode Selector Inside Private Lobby (Host switches mode for the entire room!) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 12 }}>
              {MODE_TABS.map((m) => {
                const active = partyMode === m.id;
                const shortName = m.id === 'sniper' ? 'SNIPER' : m.id === 'sumo' ? 'SUMO' : m.id === 'colorDrop' ? 'RENK' : 'TAÇ';
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      if (!isHost) return;
                      audioManager.playSfx('ui_click', 0.5);
                      useGameStore.getState().setPartyMode(m.id);
                      socketClient.setRoomMode(m.id, selectedMap, chaosMode);
                    }}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 10,
                      border: active ? `2px solid ${m.accent}` : '1px solid rgba(255,255,255,0.14)',
                      background: active ? `${m.accent}2e` : 'rgba(255,255,255,0.05)',
                      color: active ? m.accent : 'rgba(248,250,252,0.72)',
                      fontSize: 11,
                      fontWeight: 900,
                      letterSpacing: '0.06em',
                      cursor: isHost ? 'pointer' : 'default',
                    }}
                  >
                    {shortName}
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
                    padding: '9px 14px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.06)',
                    borderLeft: `3px solid ${partyMode !== 'sniper' ? '#a855f7' : p.role === 'sniper' ? '#facc15' : '#38bdf8'}`,
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: partyMode !== 'sniper' ? '#c084fc' : p.role === 'sniper' ? '#facc15' : '#38bdf8',
                    }}
                  >
                    {partyMode !== 'sniper' ? 'OYUNCU' : p.role === 'sniper' ? 'KULE SNIPER' : 'KAÇAK'}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {isHost && (
                <button
                  onClick={() => socketClient.startMatch()}
                  style={{ ...heroCtaStyle('linear-gradient(135deg, #eab308, #f97316)', '#090d16'), flex: 1, padding: '12px 16px', fontSize: 16 }}
                >
                  MAÇI BAŞLAT
                </button>
              )}
              {partyMode === 'sniper' && (
                <button onClick={() => socketClient.toggleRole()} style={secondaryPillStyle}>
                  ROL DEĞİŞTİR
                </button>
              )}
              <button
                onClick={() => {
                  socketClient.leaveRoom();
                  useGameStore.getState().returnToMenu();
                }}
                style={secondaryPillStyle}
              >
                AYRIL
              </button>
            </div>
          </div>
        )}

        {/* Party / Settings Clean Slide-Over Card */}
        {phase === 'menu' && drawer !== 'none' && (
          <div style={{ ...glassPanelStyle, pointerEvents: 'auto', width: 'min(420px, 92vw)', maxHeight: '76vh', overflowY: 'auto' }}>
            {drawer === 'party' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 26, fontWeight: 900 }}>
                    ARKADAŞLARLA OYNA
                  </span>
                  <button onClick={() => setDrawer('none')} style={secondaryPillStyle}>
                    KAPAT
                  </button>
                </div>
                <button
                  onClick={handleCreateRoom}
                  style={{ ...heroCtaStyle('linear-gradient(135deg, #0284c7, #38bdf8)', '#ffffff'), width: '100%', padding: '12px 18px', fontSize: 16 }}
                >
                  YENİ ODA OLUŞTUR (4 HANELİ KOD)
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase().slice(0, 4))}
                    placeholder="KOD (ÖRN: 4X9K)"
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      color: '#fff',
                      fontWeight: 800,
                      letterSpacing: '0.18em',
                      outline: 'none',
                    }}
                  />
                  <button onClick={handleJoinRoom} style={{ ...secondaryPillStyle, background: '#facc15', color: '#090d16', border: 'none' }}>
                    KATIL
                  </button>
                </div>
                {partyError && <div style={{ fontSize: 12, color: '#fca5a5' }}>{partyError}</div>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 26, fontWeight: 900 }}>
                    OYUN AYARLARI
                  </span>
                  <button onClick={() => setDrawer('none')} style={secondaryPillStyle}>
                    KAPAT
                  </button>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>GRAFİK KALİTESİ</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                      <button
                        key={q}
                        onClick={() => useGameStore.getState().updateSettings({ quality: q })}
                        style={chipBtn(settings.quality === q, '#facc15')}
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
                    style={{ width: 140, accentColor: '#facc15' }}
                  />
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>SES &amp; TİTREŞİM</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => {
                        useGameStore.getState().updateSettings({ soundEnabled: !settings.soundEnabled });
                        soundEngine.syncMute();
                        audioManager.syncMute();
                      }}
                      style={chipBtn(settings.soundEnabled, '#22c55e')}
                    >
                      {settings.soundEnabled ? 'SES AÇIK' : 'SESSİZ'}
                    </button>
                    <button
                      onClick={() => useGameStore.getState().updateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
                      style={chipBtn(settings.hapticsEnabled, '#38bdf8')}
                    >
                      TİTREŞİM
                    </button>
                  </div>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>TÜRKÇE SPİKER</span>
                  <button
                    onClick={() => useGameStore.getState().updateSettings({ announcerEnabled: !settings.announcerEnabled })}
                    style={chipBtn(settings.announcerEnabled, '#a855f7')}
                  >
                    {settings.announcerEnabled ? 'AÇIK' : 'KAPALI'}
                  </button>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>RELEASE-TO-FIRE (MOBİL)</span>
                  <button
                    onClick={() => useGameStore.getState().updateSettings({ releaseToFire: !settings.releaseToFire })}
                    style={chipBtn(settings.releaseToFire, '#f97316')}
                  >
                    {settings.releaseToFire ? 'AÇIK' : 'KAPALI'}
                  </button>
                </div>

                <div style={settingRow}>
                  <span style={settingTitle}>MOBİL TUŞ DÜZENİ</span>
                  <button
                    onClick={() => {
                      audioManager.playSfx('ui_click', 0.5);
                      setDrawer('none');
                      useMobileLayoutStore.getState().setEditing(true);
                    }}
                    style={chipBtn(true, '#facc15')}
                  >
                    ⚙ TUŞLARI DÜZENLE
                  </button>
                </div>

                <div style={{ ...settingRow, borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12 }}>
                  <span style={settingTitle}>BAŞTAN BAŞLA (PROFİL SIFIRLA)</span>
                  <button
                    onClick={() => {
                      audioManager.playSfx('ui_click', 0.5);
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
                    }}
                    style={chipBtn(true, '#ef4444')}
                  >
                    ↺ SIFIRLA
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* === BOTTOM DOCK: Clean Mode Options (Left) + GIANT HERO PLAY CTA (Right) === */}
      {phase === 'menu' && (
        <footer
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: isCompact ? 10 : 20,
            flexWrap: isCompact ? 'nowrap' : 'wrap',
          }}
        >
          {/* LEFT: Contextual Mode Controls */}
          <div style={{ flex: isCompact ? '1 1 56%' : '1 1 360px', maxWidth: isCompact ? '58vw' : 'min(620px, 60vw)', display: 'flex', flexDirection: 'column', gap: isCompact ? 5 : 10 }}>
            {partyMode === 'sniper' ? (
              <>
                {/* Clean 5-Map Horizontal Card Strip (Character selection lives in Startup Screen & GÖRÜNÜM!) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: isCompact ? 4 : 8 }}>
                  {MAPS.map((m) => {
                    const active = selectedMap === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => {
                          audioManager.playSfx('ui_click', 0.5);
                          React.startTransition(() => {
                            useGameStore.getState().setSelectedMap(m.id);
                          });
                        }}
                        style={{
                          padding: isCompact ? '5px 5px' : '10px 10px 9px',
                          borderRadius: isCompact ? 8 : 12,
                          background: active ? m.grad : 'rgba(12, 18, 32, 0.78)',
                          backdropFilter: 'blur(10px)',
                          border: active ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.15)',
                          boxShadow: active ? `0 8px 24px ${m.accent}55` : 'none',
                          textAlign: 'left',
                          cursor: 'pointer',
                          color: '#ffffff',
                          transition: 'transform 0.14s ease',
                          transform: active ? 'translateY(-2px)' : 'none',
                        }}
                      >
                        <div
                          style={{
                            fontFamily: "'Rubik', 'Plus Jakarta Sans', sans-serif",
                            fontSize: isCompact ? 9.5 : 13.5,
                            fontWeight: 800,
                            letterSpacing: '0.01em',
                            lineHeight: 1.12,
                          }}
                        >
                          {m.name}
                        </div>
                        {!isCompact && (
                          <div style={{ fontSize: 10, opacity: active ? 0.95 : 0.65, marginTop: 3 }}>
                            {m.tag}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Clean Focused Info Card for Sumo / Color Drop / Crown (ultra-slim on mobile so 3D arena stays 100% visible!) */
              <div style={{ ...glassPanelStyle, padding: isCompact ? '8px 12px' : '16px 20px', maxWidth: isCompact ? 340 : 520 }}>
                {!isCompact && (
                  <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.2em', color: activeModeTab.accent }}>
                    {partyMode === 'sumo'
                      ? 'PARÇALANAN ARENA · 5 ÖZEL YETENEK'
                      : partyMode === 'crown'
                      ? '3 KATLI KALE · 25 SN TAÇ TUT'
                      : '6×6 RENK & SEMBOL IZGARASI · DEV LED EKRAN'}
                  </div>
                )}
                <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: isCompact ? 18 : 34, fontWeight: 900, marginTop: isCompact ? 0 : 2, lineHeight: 1.1 }}>
                  {partyMode === 'sumo' ? 'DEV MASA SUMOSU' : partyMode === 'crown' ? 'TAÇ KAPMACA' : 'RENK & SEMBOL DÜŞÜŞÜ'}
                </div>
                {!isCompact && (
                  <p style={{ margin: '6px 0 12px', fontSize: 13, color: '#cbd5e1', lineHeight: 1.45 }}>
                    {partyMode === 'sumo'
                      ? 'Spot ışıkları altındaki dev masada rakiplerini yumruk ve atılma ile aşağı it. Zemin karoları zamanla kopup düşer!'
                      : partyMode === 'crown'
                      ? 'Altın tacı kap, 3 katlı kalede zıpla ve rakiplerinden kaçarak toplam 25 saniye taç tut!'
                      : 'Arka duvardaki dev LED ekrana bak, süre bitmeden doğru renk veya sembol karesine koş ve rakiplerini kenardan it!'}
                  </p>
                )}
                {partyMode !== 'crown' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 6 : 10, marginTop: isCompact ? 6 : 0 }}>
                    <span style={{ fontSize: isCompact ? 9.5 : 11, fontWeight: 800, letterSpacing: '0.12em', color: '#94a3b8' }}>RAUND:</span>
                    {[1, 3, 5].map((r) => (
                      <button
                        key={r}
                        onClick={() => {
                          audioManager.playSfx('ui_click', 0.45);
                          useGameStore.getState().setTotalRounds(r);
                        }}
                        style={{
                          ...chipBtn(totalRounds === r, activeModeTab.accent),
                          ...(isCompact ? { padding: '4px 8px', fontSize: 10 } : {}),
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

          {/* RIGHT: KAOS RULETİ CARD + BIG HERO PLAY CTA BUTTONS */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: isCompact ? 6 : 10, flexShrink: 0 }}>
            {partyMode === 'sniper' ? (
              <>
                <button
                  onClick={() => {
                    audioManager.playSfx('ui_toggle', 0.6);
                    useGameStore.getState().setChaosMode(!chaosMode);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: isCompact ? 8 : 13,
                    padding: isCompact ? '6px 12px 6px 10px' : '11px 18px 11px 14px',
                    borderRadius: isCompact ? 12 : 16,
                    background: chaosMode
                      ? 'linear-gradient(135deg, rgba(22, 163, 74, 0.94) 0%, rgba(21, 128, 61, 0.96) 100%)'
                      : 'rgba(10, 15, 28, 0.88)',
                    backdropFilter: 'blur(14px)',
                    border: chaosMode ? '2px solid #86efac' : '1.5px solid rgba(255,255,255,0.22)',
                    boxShadow: chaosMode
                      ? '0 10px 30px rgba(34, 197, 94, 0.48), inset 0 1px 0 rgba(255,255,255,0.3)'
                      : '0 10px 28px rgba(0,0,0,0.48)',
                    color: '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div style={{ transform: isCompact ? 'scale(0.76)' : 'none', transformOrigin: 'center', margin: isCompact ? '-5px' : 0 }}>
                    <ChaosRouletteWheelIcon active={chaosMode} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span
                        style={{
                          fontFamily: "'Rubik', sans-serif",
                          fontSize: isCompact ? 12.5 : 16,
                          fontWeight: 900,
                          letterSpacing: '0.03em',
                        }}
                      >
                        KAOS MODU
                      </span>
                      <span
                        style={{
                          fontSize: isCompact ? 9 : 10,
                          fontWeight: 800,
                          padding: isCompact ? '2px 7px' : '3px 10px',
                          borderRadius: 999,
                          background: chaosMode ? '#bbf7d0' : 'rgba(255,255,255,0.12)',
                          color: chaosMode ? '#052e16' : '#cbd5e1',
                        }}
                      >
                        {chaosMode ? 'AÇIK' : 'KAPALI'}
                      </span>
                    </div>
                    {!isCompact && (
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: chaosMode ? '#dcfce7' : '#94a3b8',
                          marginTop: 2,
                        }}
                      >
                        Rastgele Özellik Ruleti
                      </div>
                    )}
                  </div>
                </button>

                <div style={{ display: 'flex', gap: isCompact ? 6 : 12, flexWrap: isCompact ? 'nowrap' : 'wrap' }}>
                <button
                  onClick={() => {
                    audioManager.unlock();
                    audioManager.playSfx('ui_click', 0.65);
                    useGameStore.getState().startSoloMatch('runner_solo');
                  }}
                  style={{
                    ...heroCtaStyle('linear-gradient(135deg, #0369a1 0%, #0284c7 100%)', '#ffffff'),
                    ...(isCompact ? { padding: '8px 12px', minWidth: 112, borderRadius: 12 } : {}),
                  }}
                >
                  {!isCompact && <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', opacity: 0.92 }}>SOLO MOD</span>}
                  <span style={{ fontSize: isCompact ? 14 : 21, fontWeight: 900, lineHeight: 1.05 }}>KAÇAK OYNA</span>
                </button>
                <button
                  onClick={() => {
                    audioManager.unlock();
                    audioManager.playSfx('ui_click', 0.65);
                    useGameStore.getState().startSoloMatch('sniper_solo');
                  }}
                  style={{
                    ...heroCtaStyle('linear-gradient(135deg, #d97706 0%, #facc15 100%)', '#090d16'),
                    ...(isCompact ? { padding: '8px 12px', minWidth: 112, borderRadius: 12 } : {}),
                  }}
                >
                  {!isCompact && <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', opacity: 0.85 }}>KULE NİŞANCISI</span>}
                  <span style={{ fontSize: isCompact ? 14 : 21, fontWeight: 900, lineHeight: 1.05 }}>SNIPER OYNA</span>
                </button>
              </div>
              </>
            ) : partyMode === 'sumo' ? (
              <button
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playSfx('countdown_go', 0.55);
                  useGameStore.getState().startPartyMode('sumo');
                }}
                style={{
                  ...heroCtaStyle('linear-gradient(135deg, #ea580c 0%, #facc15 100%)', '#090d16'),
                  minWidth: isCompact ? 150 : 260,
                  ...(isCompact ? { padding: '9px 16px', borderRadius: 12 } : {}),
                }}
              >
                {!isCompact && <span style={{ fontSize: 10.5, letterSpacing: '0.2em', opacity: 0.85 }}>{totalRounds} RAUND · 6 OYUNCU</span>}
                <span style={{ fontSize: isCompact ? 16 : 30, lineHeight: 1 }}>SUMOYA BAŞLA</span>
              </button>
            ) : partyMode === 'colorDrop' ? (
              <button
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playSfx('countdown_go', 0.55);
                  useGameStore.getState().startPartyMode('colorDrop');
                }}
                style={{
                  ...heroCtaStyle('linear-gradient(135deg, #6d28d9 0%, #be185d 100%)', '#ffffff'),
                  minWidth: isCompact ? 150 : 260,
                  ...(isCompact ? { padding: '9px 16px', borderRadius: 12 } : {}),
                }}
              >
                {!isCompact && <span style={{ fontSize: 10.5, letterSpacing: '0.2em', opacity: 0.9 }}>{totalRounds} RAUND · 6 OYUNCU</span>}
                <span style={{ fontSize: isCompact ? 16 : 30, lineHeight: 1 }}>ARENAYA GİR</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playSfx('countdown_go', 0.55);
                  useGameStore.getState().startPartyMode('crown');
                }}
                style={{
                  ...heroCtaStyle('linear-gradient(135deg, #eab308 0%, #f97316 100%)', '#090d16'),
                  minWidth: isCompact ? 150 : 260,
                  ...(isCompact ? { padding: '9px 16px', borderRadius: 12 } : {}),
                }}
              >
                {!isCompact && <span style={{ fontSize: 10.5, letterSpacing: '0.2em', opacity: 0.85 }}>25 SN HEDEF · ŞATO &amp; TRAMBOLİN</span>}
                <span style={{ fontSize: isCompact ? 16 : 30, lineHeight: 1 }}>TACI KAP!</span>
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
};

const glassPanelStyle: React.CSSProperties = {
  background: 'rgba(10, 15, 28, 0.84)',
  backdropFilter: 'blur(16px)',
  border: '1px solid rgba(255,255,255,0.16)',
  borderRadius: 16,
  padding: '18px 20px',
  boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
};

function utilityPillStyle(active: boolean, accent: string): React.CSSProperties {
  return {
    padding: '7px 13px',
    borderRadius: 999,
    background: active ? accent : 'rgba(12, 18, 32, 0.72)',
    backdropFilter: 'blur(10px)',
    border: `1px solid ${active ? accent : 'rgba(255,255,255,0.18)'}`,
    color: active ? '#090d16' : '#f1f5f9',
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: '0.1em',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  };
}

function heroCtaStyle(bg: string, color: string): React.CSSProperties {
  return {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    padding: '14px 28px',
    borderRadius: 14,
    border: '2px solid rgba(255,255,255,0.45)',
    background: bg,
    color,
    fontFamily: "'Rubik', 'Plus Jakarta Sans', sans-serif",
    fontWeight: 900,
    letterSpacing: '0.03em',
    cursor: 'pointer',
    boxShadow: '0 14px 36px rgba(0,0,0,0.55)',
  };
}

const secondaryPillStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 10,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.18)',
  color: '#f8fafc',
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: '0.1em',
  cursor: 'pointer',
};

const settingRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '8px 12px',
  borderRadius: 10,
  background: 'rgba(255,255,255,0.04)',
};

const settingTitle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: '0.12em',
  color: '#cbd5e1',
};

function chipBtn(active: boolean, accent: string): React.CSSProperties {
  return {
    padding: '6px 12px',
    borderRadius: 999,
    border: `1px solid ${active ? accent : 'rgba(255,255,255,0.18)'}`,
    background: active ? accent : 'rgba(255,255,255,0.06)',
    color: active ? '#090d16' : '#e2e8f0',
    fontSize: 10.5,
    fontWeight: 900,
    letterSpacing: '0.08em',
    cursor: 'pointer',
  };
}
