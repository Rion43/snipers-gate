import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { inputState, resetTransientInputs } from './inputState';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { haptics } from './haptics';
import { TACTICAL_BG, keycapBadge, UI_FONT_BODY, UI_FONT_DISPLAY } from '../ui/uiTheme';
import { MobileBtnId, useMobileLayoutStore } from './mobileLayoutStore';

const JOY_MAX_R = 52;
const FORCE_TOUCH_PREVIEW =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('touch') === '1';

// Crisp Pro Mobile Shooter SVG Icons (PUBG / COD Mobile transparent silhouette style)
function JumpSvg({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13" cy="5" r="2.1" fill="currentColor" stroke="none" />
      <path d="M9.5 11.5L12.5 8.5L16.5 10.5" />
      <path d="M12.5 8.5L11 14L15 16.5L14 20.5" />
      <path d="M11 14L7.5 16.5" />
      <path d="M5 19.5L5 14.5M3 16.5L5 14.5L7 16.5" strokeWidth="1.8" opacity="0.85" />
    </svg>
  );
}

function CrouchSvg({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13.5" cy="7.5" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 11L9.5 14.5L13.5 16L13 20" />
      <path d="M12 11L15.5 13L18 12" />
      <path d="M9.5 14.5L7 19.5" />
    </svg>
  );
}

function ProneSvg({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18.5" cy="14.5" r="2" fill="currentColor" stroke="none" />
      <path d="M4 17.5L11.5 17.5L16 15.5" />
      <path d="M15 16L17.5 18.5" />
      <path d="M3 20.5H21" strokeWidth="1.5" opacity="0.55" />
    </svg>
  );
}

function ItemSvg({ type, size = 24 }: { type: 'smoke' | 'decoy'; size?: number }) {
  if (type === 'smoke') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="8" y="8" width="8" height="12" rx="2" />
        <path d="M10 8V5.5H14V8" />
        <path d="M14 5.5C15.8 5.5 17 4.4 17 3" />
        <path d="M5 12C3.8 11 4.2 9 6 9" opacity="0.7" />
        <path d="M19 13C20.4 12 20.2 10 18.5 10" opacity="0.7" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M5.5 8.5A8 8 0 0 1 18.5 8.5" opacity="0.8" />
      <path d="M8 17.5A6 6 0 0 0 16 17.5" opacity="0.8" />
    </svg>
  );
}

function ScopeSvg({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M12 2.5V6M12 18V21.5M2.5 12H6M18 12H21.5" />
    </svg>
  );
}

function FireSvg({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3L15.5 9.5L21 12L15.5 14.5L12 21L8.5 14.5L3 12L8.5 9.5Z" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ReloadSvg({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12a8 8 0 1 1-2.3-5.6" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}

function ThermalSvg({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function BreathSvg({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10h11a3 3 0 1 0-3-3" />
      <path d="M3 14h15a2.5 2.5 0 1 1-2.5 2.5" />
    </svg>
  );
}

const BTN_LABELS: Record<MobileBtnId, string> = {
  jump: 'ZIPLA',
  crouch: 'EĞİL',
  prone: 'YAT',
  item: 'EŞYA',
  emote: 'ALAY',
  ability: 'ÖZELLİK',
  sniperFire: 'SAĞ ATEŞ',
  sniperFireLeft: 'SOL ATEŞ',
  sniperScope: 'DÜRBÜN',
  sniperReload: 'ŞARJÖR',
  sniperBreath: 'NEFES',
  sniperThermal: 'X-RAY',
};

export function DraggableMobileSlot({
  id,
  size,
  onTrigger,
  active,
  accent,
  disabled,
  ariaLabel,
  children,
}: {
  id: MobileBtnId;
  size: number;
  onTrigger: () => void;
  active: boolean;
  accent: string;
  disabled?: boolean;
  ariaLabel: string;
  children: React.ReactNode;
}) {
  const pos = useMobileLayoutStore((s) => s.layout[id]);
  const editing = useMobileLayoutStore((s) => s.editing);
  const selected = useMobileLayoutStore((s) => s.selectedBtn === id);
  const selectBtn = useMobileLayoutStore((s) => s.selectBtn);
  const updateBtn = useMobileLayoutStore((s) => s.updateBtn);
  const dragRef = useRef<{ active: boolean; pointerId: number }>({ active: false, pointerId: -1 });

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (editing) {
      selectBtn(id);
      dragRef.current = { active: true, pointerId: e.pointerId };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }
    if (!disabled) onTrigger();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!editing || !dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const xPct = Math.max(5, Math.min(95, (e.clientX / window.innerWidth) * 100));
    const yPct = Math.max(14, Math.min(92, (e.clientY / window.innerHeight) * 100));
    updateBtn(id, { xPct, yPct });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = -1;
    }
  };

  const viewportScale =
    typeof window !== 'undefined' ? Math.max(0.76, Math.min(1.05, window.innerHeight / 430)) : 1;

  return (
    <button
      aria-label={ariaLabel}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        ...mobileCircleBtn(active, accent, size),
        position: 'fixed',
        left: `${pos.xPct}%`,
        top: `${pos.yPct}%`,
        transform: `translate(-50%, -50%) scale(${(pos.scale * viewportScale).toFixed(3)})`,
        opacity: editing ? Math.max(0.55, pos.opacity) : disabled ? pos.opacity * 0.48 : pos.opacity,
        outline: editing ? (selected ? '2px solid #facc15' : '1.5px dashed rgba(255,255,255,0.65)') : 'none',
        outlineOffset: 3,
        pointerEvents: 'auto',
        zIndex: editing ? (selected ? 46 : 44) : 29,
      }}
    >
      {children}
    </button>
  );
}

function MobileLayoutEditorBar() {
  const editing = useMobileLayoutStore((s) => s.editing);
  const selectedBtn = useMobileLayoutStore((s) => s.selectedBtn);
  const layout = useMobileLayoutStore((s) => s.layout);
  const setEditing = useMobileLayoutStore((s) => s.setEditing);
  const updateBtn = useMobileLayoutStore((s) => s.updateBtn);
  const saveLayout = useMobileLayoutStore((s) => s.saveLayout);
  const resetLayout = useMobileLayoutStore((s) => s.resetLayout);
  const cancelEdit = useMobileLayoutStore((s) => s.cancelEdit);

  if (!editing) {
    return (
      <button
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          haptics.uiTap();
          setEditing(true);
        }}
        style={{
          position: 'fixed',
          top: 12,
          right: 14,
          zIndex: 27,
          padding: '6px 10px',
          borderRadius: 999,
          border: '1px solid rgba(255,255,255,0.28)',
          background: 'rgba(8, 12, 20, 0.36)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          color: '#f8fafc',
          fontFamily: UI_FONT_DISPLAY,
          fontSize: 11.5,
          fontWeight: 900,
          letterSpacing: '0.08em',
          cursor: 'pointer',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        ⚙ TUŞLAR
      </button>
    );
  }

  const sel = selectedBtn ? layout[selectedBtn] : null;
  return (
    <>
      {/* Subtle dotted grid while arranging buttons */}
      <div
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 40,
          background: 'rgba(4, 8, 16, 0.42)',
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          pointerEvents: 'auto',
        }}
      />
      <div
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: 10,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 10,
          padding: '8px 14px',
          borderRadius: 14,
          background: 'rgba(10, 14, 22, 0.92)',
          border: '1.5px solid rgba(250, 204, 21, 0.55)',
          color: '#f8fafc',
          pointerEvents: 'auto',
          maxWidth: '94vw',
        }}
      >
        <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 13, fontWeight: 900, color: '#facc15', letterSpacing: '0.08em' }}>
          {selectedBtn ? `TUŞ: ${BTN_LABELS[selectedBtn]}` : 'SÜRÜKLE & DÜZENLE'}
        </span>
        {selectedBtn && sel && (
          <>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700 }}>
              BOYUT
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={sel.scale}
                onChange={(e) => updateBtn(selectedBtn, { scale: parseFloat(e.target.value) })}
                style={{ width: 66, accentColor: '#facc15' }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700 }}>
              ŞEFFAF
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={sel.opacity}
                onChange={(e) => updateBtn(selectedBtn, { opacity: parseFloat(e.target.value) })}
                style={{ width: 66, accentColor: '#38bdf8' }}
              />
            </label>
          </>
        )}
        <button
          onClick={() => resetLayout()}
          style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
        >
          ↺ SIFIRLA
        </button>
        <button
          onClick={() => cancelEdit()}
          style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.5)', background: 'rgba(239,68,68,0.18)', color: '#fca5a5', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
        >
          ✕ İPTAL
        </button>
        <button
          onClick={() => saveLayout()}
          style={{ padding: '4px 12px', borderRadius: 8, border: 'none', background: '#22c55e', color: '#052e16', fontSize: 11.5, fontWeight: 900, cursor: 'pointer' }}
        >
          ✓ KAYDET
        </button>
      </div>
    </>
  );
}

function KeyHint({ k, label, highlight }: { k: string; label: string; highlight?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span style={{ ...keycapBadge, color: highlight || '#f8fafc' }}>{k}</span>
      <span style={{ fontSize: 10.5, fontWeight: 600, color: '#cbd5e1' }}>{label}</span>
    </span>
  );
}

export const MobileControls: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const partyMode = useGameStore((s) => s.partyMode);
  const role = useGameStore((s) => s.role);
  const stance = useGameStore((s) => s.stance);
  const inventory = useGameStore((s) => s.inventory);
  const scoped = useGameStore((s) => s.scoped);
  const zoomLevel = useGameStore((s) => s.zoomLevel);
  const breathActive = useGameStore((s) => s.breathActive);
  const breathCooldown = useGameStore((s) => s.breathCooldown);
  const thermalActive = useGameStore((s) => s.thermalActive);
  const thermalCooldown = useGameStore((s) => s.thermalCooldown);
  const ammoInMag = useGameStore((s) => s.ammoInMag);
  const ammoReserve = useGameStore((s) => s.ammoReserve);
  const isReloading = useGameStore((s) => s.isReloading);
  const releaseToFire = useGameStore((s) => s.settings.releaseToFire);

  const inputMode = useGameStore((s) => s.inputMode);
  const isTouchMode = inputMode === 'touch' || FORCE_TOUCH_PREVIEW;
  const editingLayout = useMobileLayoutStore((s) => s.editing);
  const [showKeyHelp, setShowKeyHelp] = useState(false);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const store = useGameStore.getState();
      if (e.pointerType === 'mouse' && store.inputMode !== 'desktop') {
        store.setInputMode('desktop');
      } else if (e.pointerType === 'touch' && store.inputMode !== 'touch') {
        store.setInputMode('touch');
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Hold H on desktop to peek controls (zero permanent keybind manual clutter!)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setShowKeyHelp(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setShowKeyHelp(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  const joyTouchIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef({ x: 90, y: 220 });
  const lookTouchIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef({ x: 0, y: 0 });
  const [joyVisual, setJoyVisual] = useState<{
    active: boolean;
    originX: number;
    originY: number;
    dx: number;
    dy: number;
    sprinting: boolean;
  }>({ active: false, originX: 90, originY: 220, dx: 0, dy: 0, sprinting: false });

  // CRITICAL: Always clear stuck touch IDs & joystick vectors when leaving 'playing' phase!
  useEffect(() => {
    if (phase !== 'playing') {
      joyTouchIdRef.current = null;
      lookTouchIdRef.current = null;
      resetTransientInputs();
      setJoyVisual((prev) => (prev.active ? { ...prev, active: false, dx: 0, dy: 0, sprinting: false } : prev));
    }
  }, [phase]);

  // When editing mobile button layout from Settings (or in-game!), show the matching Sniper OR Runner controls!
  if (editingLayout) {
    const editSniper = role === 'sniper' && partyMode === 'sniper';
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 45, touchAction: 'none' }}>
        <MobileLayoutEditorBar />
        {editSniper ? (
          <>
            <DraggableMobileSlot id="sniperFire" size={74} active={false} accent="#ef4444" ariaLabel="Sağ Ateş" onTrigger={() => {}}>
              <span style={{ fontSize: 24, lineHeight: 1 }}>🎯</span>
              <span style={mobileMiniLabel}>ATEŞ</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="sniperFireLeft" size={62} active={false} accent="#ef4444" ariaLabel="Sol Ateş" onTrigger={() => {}}>
              <span style={{ fontSize: 20, lineHeight: 1 }}>🎯</span>
              <span style={mobileMiniLabel}>SOL ATEŞ</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="sniperScope" size={62} active={false} accent="#facc15" ariaLabel="Dürbün" onTrigger={() => {}}>
              <ScopeSvg size={26} />
              <span style={mobileMiniLabel}>DÜRBÜN</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="sniperReload" size={54} active={false} accent="#38bdf8" ariaLabel="Şarjör" onTrigger={() => {}}>
              <ReloadSvg size={22} />
              <span style={mobileMiniLabel}>ŞARJÖR</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="sniperBreath" size={54} active={false} accent="#22d3ee" ariaLabel="Nefes" onTrigger={() => {}}>
              <BreathSvg size={22} />
              <span style={mobileMiniLabel}>NEFES</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="sniperThermal" size={54} active={false} accent="#f97316" ariaLabel="X-Ray" onTrigger={() => {}}>
              <ThermalSvg size={22} />
              <span style={mobileMiniLabel}>X-RAY</span>
            </DraggableMobileSlot>
          </>
        ) : (
          <>
            <DraggableMobileSlot id="jump" size={66} active={false} accent="#34d399" ariaLabel="Zıpla" onTrigger={() => {}}>
              <JumpSvg size={28} />
              <span style={mobileMiniLabel}>ZIPLA</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="crouch" size={58} active={false} accent="#f5b82e" ariaLabel="Eğil" onTrigger={() => {}}>
              <CrouchSvg size={26} />
              <span style={mobileMiniLabel}>EĞİL</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="prone" size={56} active={false} accent="#38bdf8" ariaLabel="Yat" onTrigger={() => {}}>
              <ProneSvg size={26} />
              <span style={mobileMiniLabel}>YAT</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="item" size={56} active={true} accent="#fbbf24" ariaLabel="Eşya" onTrigger={() => {}}>
              <ItemSvg type="smoke" size={24} />
              <span style={mobileMiniLabel}>SİS</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="ability" size={62} active={true} accent="#a855f7" ariaLabel="Özellik" onTrigger={() => {}}>
              <span style={{ fontSize: 22, lineHeight: 1 }}>⚡</span>
              <span style={mobileMiniLabel}>ÖZELLİK</span>
            </DraggableMobileSlot>
            <DraggableMobileSlot id="emote" size={44} active={false} accent="#e2e8f0" ariaLabel="Alay" onTrigger={() => {}}>
              <span style={{ fontSize: 17, lineHeight: 1 }}>👋</span>
            </DraggableMobileSlot>
          </>
        )}
      </div>
    );
  }

  if (phase !== 'playing') return null;

  // === DESKTOP PC: ZERO PERMANENT KEYBIND MANUAL (Hold [H] to peek controls!) ===
  if (!isTouchMode) {
    if (partyMode !== 'sniper' || !showKeyHelp) return null;
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: 16,
            background: TACTICAL_BG,
            border: '1px solid rgba(255,255,255,0.2)',
            borderLeft: `3px solid ${role === 'sniper' ? '#f5b82e' : '#00d1ff'}`,
            boxShadow: '0 4px 0 rgba(0,0,0,0.55)',
            padding: '8px 14px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px 14px',
            maxWidth: 460,
          }}
        >
          {role === 'sniper' ? (
            <>
              <KeyHint k="LMB" label="ATEŞ" highlight="#f5b82e" />
              <KeyHint k="RMB" label="DÜRBÜN" />
              <KeyHint k="1-3" label="ZOOM" />
              <KeyHint k="SHIFT" label="NEFES" />
              <KeyHint k="T" label="TERMAL" />
              <KeyHint k="R" label="ŞARJÖR" />
            </>
          ) : (
            <>
              <KeyHint k="WASD" label="HAREKET" />
              <KeyHint k="SHIFT" label="KOŞ" />
              <KeyHint k="SPACE" label="ZIPLA" />
              <KeyHint k="C" label="EĞİL" />
              <KeyHint k="Z" label="YAT" />
              <KeyHint k="E" label="EŞYA" />
              <KeyHint k="G" label="ALAY" />
            </>
          )}
        </div>
      </div>
    );
  }

  // === TOUCH HANDLERS ===
  const onLeftZoneTouchStart = (e: React.TouchEvent) => {
    soundEngine.unlock();
    audioManager.unlock();
    if (joyTouchIdRef.current !== null) return;
    const t = e.changedTouches[0];
    joyTouchIdRef.current = t.identifier;
    joyOriginRef.current = { x: t.clientX, y: t.clientY };
    setJoyVisual({
      active: true,
      originX: t.clientX,
      originY: t.clientY,
      dx: 0,
      dy: 0,
      sprinting: false,
    });
  };

  const onLeftZoneTouchMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchIdRef.current) {
        const rawDx = t.clientX - joyOriginRef.current.x;
        const rawDy = t.clientY - joyOriginRef.current.y;
        const dist = Math.hypot(rawDx, rawDy);
        const clamped = Math.min(dist, JOY_MAX_R);
        const ang = Math.atan2(rawDy, rawDx);
        const dx = Math.cos(ang) * clamped;
        const dy = Math.sin(ang) * clamped;
        // High-sensitivity mobile curve: reach 100% movement speed & sprint with half the thumb travel!
        const effectiveR = JOY_MAX_R * 0.52;
        const magNorm = Math.min(1, dist / effectiveR);
        const normX = dist > 2 ? Math.cos(ang) * magNorm : 0;
        const normY = dist > 2 ? -Math.sin(ang) * magNorm : 0;
        const sprinting = magNorm >= 0.72;

        inputState.moveX = normX;
        inputState.moveY = normY;
        inputState.autoSprint = sprinting;

        setJoyVisual((prev) => ({ ...prev, dx, dy, sprinting }));
      }
    }
  };

  const onLeftZoneTouchEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchIdRef.current) {
        joyTouchIdRef.current = null;
        inputState.moveX = 0;
        inputState.moveY = 0;
        inputState.autoSprint = false;
        setJoyVisual((prev) => ({ ...prev, active: false, dx: 0, dy: 0, sprinting: false }));
      }
    }
  };

  const onLookTouchStart = (e: React.TouchEvent) => {
    soundEngine.unlock();
    audioManager.unlock();
    if (lookTouchIdRef.current !== null) return;
    const t = e.changedTouches[0];
    lookTouchIdRef.current = t.identifier;
    lastLookPosRef.current = { x: t.clientX, y: t.clientY };
  };

  const onLookTouchMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchIdRef.current) {
        const dx = t.clientX - lastLookPosRef.current.x;
        const dy = t.clientY - lastLookPosRef.current.y;
        lastLookPosRef.current = { x: t.clientX, y: t.clientY };
        inputState.lookDeltaX += dx;
        inputState.lookDeltaY += dy;
      }
    }
  };

  const onLookTouchEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
        lookTouchIdRef.current = null;
        if (role === 'sniper' && releaseToFire && scoped) {
          inputState.sniperFireRequested = true;
        }
      }
    }
  };

  // === RUNNER & PARTY MODE MOBILE CONTROLS (zIndex: 16 below HUD zIndex: 25, top: 56px clears ESC // MENÜ!) ===
  if (role === 'runner' || partyMode !== 'sniper') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 16, touchAction: 'none' }}>
        <div
          onTouchStart={onLeftZoneTouchStart}
          onTouchMove={onLeftZoneTouchMove}
          onTouchEnd={onLeftZoneTouchEnd}
          onTouchCancel={onLeftZoneTouchEnd}
          style={{
            position: 'absolute',
            left: 0,
            top: 56,
            width: '48%',
            bottom: 0,
            pointerEvents: 'auto',
            touchAction: 'none',
          }}
        >
          <div
            style={{
              position: 'fixed',
              left: joyVisual.active ? joyVisual.originX - 56 : 34,
              top: joyVisual.active ? joyVisual.originY - 56 : undefined,
              bottom: joyVisual.active ? undefined : 32,
              width: 112,
              height: 112,
              borderRadius: '50%',
              border: `1.5px solid ${joyVisual.sprinting ? '#d9a441' : 'rgba(241,239,232,0.28)'}`,
              background: 'rgba(10, 13, 17, 0.34)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: joyVisual.active ? 0.95 : 0.5,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                border: '1px solid rgba(241,239,232,0.55)',
                background: joyVisual.sprinting ? 'rgba(217,164,65,0.85)' : 'rgba(241,239,232,0.28)',
                transform: `translate(${joyVisual.dx}px, ${joyVisual.dy}px)`,
              }}
            />
            {joyVisual.sprinting && (
              <span
                style={{
                  position: 'absolute',
                  top: -20,
                  fontSize: 9.5,
                  fontWeight: 700,
                  color: '#d9a441',
                  letterSpacing: '0.2em',
                }}
              >
                SPRINT
              </span>
            )}
          </div>
        </div>

        {(partyMode === 'sniper' || partyMode === 'sumo' || partyMode === 'crown') && (
          <div
            onTouchStart={onLookTouchStart}
            onTouchMove={onLookTouchMove}
            onTouchEnd={onLookTouchEnd}
            onTouchCancel={onLookTouchEnd}
            style={{
              position: 'absolute',
              right: 0,
              top: 56,
              width: '52%',
              bottom: 0,
              pointerEvents: 'auto',
              touchAction: 'none',
            }}
          />
        )}

        {partyMode === 'sniper' && (
          <>
            <MobileLayoutEditorBar />

            {/* PUBG Mobile Ergonomic Arc: ZIPLA (Upper-Right) */}
            <DraggableMobileSlot
              id="jump"
              size={66}
              active={false}
              accent="#34d399"
              ariaLabel="Zıpla"
              onTrigger={() => {
                soundEngine.unlock();
                haptics.uiTap();
                inputState.jumpRequested = true;
              }}
            >
              <JumpSvg size={28} />
              <span style={mobileMiniLabel}>ZIPLA</span>
            </DraggableMobileSlot>

            {/* EĞİL (Lower-Left of Right-Thumb Arc) */}
            <DraggableMobileSlot
              id="crouch"
              size={58}
              active={stance === 'crouch'}
              accent="#f5b82e"
              ariaLabel="Eğil"
              onTrigger={() => {
                soundEngine.unlock();
                haptics.uiTap();
                useGameStore.getState().toggleCrouch();
              }}
            >
              <CrouchSvg size={26} />
              <span style={mobileMiniLabel}>EĞİL</span>
            </DraggableMobileSlot>

            {/* YAT (Bottom-Right Corner between Crouch & Jump) */}
            <DraggableMobileSlot
              id="prone"
              size={56}
              active={stance === 'prone'}
              accent="#38bdf8"
              ariaLabel="Yat"
              onTrigger={() => {
                soundEngine.unlock();
                haptics.uiTap();
                useGameStore.getState().toggleProne();
              }}
            >
              <ProneSvg size={26} />
              <span style={mobileMiniLabel}>YAT</span>
            </DraggableMobileSlot>

            {/* CONTEXT-AWARE ITEM BUTTON: Disappears when empty (visible during layout edit!) */}
            {(inventory !== 'none' || editingLayout) && (
              <DraggableMobileSlot
                id="item"
                size={56}
                active={inventory !== 'none'}
                accent="#fbbf24"
                ariaLabel="Eşya Kullan"
                onTrigger={() => {
                  soundEngine.unlock();
                  haptics.uiTap();
                  inputState.useItemRequested = true;
                }}
              >
                <ItemSvg type={inventory === 'decoy' ? 'decoy' : 'smoke'} size={24} />
                <span style={mobileMiniLabel}>{inventory === 'decoy' ? 'YEM' : 'SİS'}</span>
              </DraggableMobileSlot>
            )}

            {/* Compact Emote Button */}
            <DraggableMobileSlot
              id="emote"
              size={44}
              active={false}
              accent="#e2e8f0"
              ariaLabel="Alay Et"
              onTrigger={() => {
                soundEngine.unlock();
                haptics.uiTap();
                useGameStore.getState().triggerEmote();
              }}
            >
              <span style={{ fontSize: 17, lineHeight: 1 }}>👋</span>
            </DraggableMobileSlot>
          </>
        )}
      </div>
    );
  }

  // === SNIPER MOBILE CONTROLS (Guarded strictly to partyMode === 'sniper'!) ===
  if (partyMode !== 'sniper') return null;

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 28, touchAction: 'none' }}>
      <div
        onTouchStart={onLookTouchStart}
        onTouchMove={onLookTouchMove}
        onTouchEnd={onLookTouchEnd}
        onTouchCancel={onLookTouchEnd}
        style={{ position: 'absolute', left: 0, right: 0, top: 56, bottom: 0, pointerEvents: 'auto', touchAction: 'none' }}
      />

      <MobileLayoutEditorBar />

      {/* Left-Side Secondary Fire Trigger (Draggable!) */}
      <DraggableMobileSlot
        id="sniperFireLeft"
        size={64}
        active={true}
        accent="#ef4444"
        ariaLabel="Sol Ateş"
        onTrigger={() => {
          soundEngine.unlock();
          inputState.sniperFireRequested = true;
        }}
      >
        <FireSvg size={28} />
      </DraggableMobileSlot>

      {/* Bottom-Left Transparent Abilities: Breath & Thermal (Draggable!) */}
      <DraggableMobileSlot
        id="sniperBreath"
        size={58}
        active={breathActive}
        accent="#38bdf8"
        disabled={breathCooldown > 0 && !breathActive}
        ariaLabel="Nefes Tut"
        onTrigger={() => {
          soundEngine.unlock();
          haptics.uiTap();
          useGameStore.getState().triggerBreathHold();
        }}
      >
        <BreathSvg size={22} />
        <span style={mobileMiniLabel}>
          {breathActive ? 'SABİT' : breathCooldown > 0 ? `${Math.ceil(breathCooldown)}S` : 'NEFES'}
        </span>
      </DraggableMobileSlot>

      <DraggableMobileSlot
        id="sniperThermal"
        size={58}
        active={thermalActive}
        accent="#ef4444"
        disabled={thermalCooldown > 0 && !thermalActive}
        ariaLabel="X-Ray Termal"
        onTrigger={() => {
          soundEngine.unlock();
          if (thermalCooldown <= 0) {
            haptics.uiTap();
            useGameStore.getState().triggerThermalScan();
            soundEngine.playThermalPulse();
          }
        }}
      >
        <ThermalSvg size={22} />
        <span style={mobileMiniLabel}>
          {thermalActive ? 'AKTİF' : thermalCooldown > 0 ? `${Math.ceil(thermalCooldown)}S` : 'X-RAY'}
        </span>
      </DraggableMobileSlot>

      {/* Right-Edge Smooth Vertical Optical Zoom Slider (2.0X – 6.0X, rock-solid on iOS Safari!) */}
      {scoped && (
        <div
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const updateZoom = (clientY: number) => {
              const ratio = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
              const nextZoom = Number((2 + ratio * 4).toFixed(1));
              useGameStore.getState().setZoomLevel(nextZoom);
            };
            updateZoom(e.clientY);
            const onMove = (ev: PointerEvent) => {
              ev.stopPropagation();
              updateZoom(ev.clientY);
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
              window.removeEventListener('pointercancel', onUp);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
          }}
          style={{
            position: 'fixed',
            right: 'max(14px, env(safe-area-inset-right))',
            top: '44%',
            transform: 'translateY(-50%)',
            width: 44,
            height: 156,
            borderRadius: 999,
            background: 'rgba(8, 12, 20, 0.42)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            border: '1.5px solid rgba(255, 255, 255, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 0',
            pointerEvents: 'auto',
            touchAction: 'none',
            zIndex: 30,
          }}
        >
          <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 10, fontWeight: 900, color: '#facc15' }}>6X</span>
          <div style={{ position: 'relative', width: 4, flex: 1, margin: '6px 0', borderRadius: 4, background: 'rgba(255,255,255,0.2)' }}>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: `${Math.max(0, Math.min(100, ((zoomLevel - 2) / 4) * 100))}%`,
                borderRadius: 4,
                background: '#facc15',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: `${Math.max(0, Math.min(100, ((zoomLevel - 2) / 4) * 100))}%`,
                transform: 'translate(-50%, 50%)',
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: '#facc15',
                color: '#090d16',
                fontFamily: UI_FONT_DISPLAY,
                fontSize: 9.5,
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 10px rgba(250, 204, 21, 0.7)',
              }}
            >
              {zoomLevel.toFixed(0)}X
            </div>
          </div>
          <span style={{ fontFamily: UI_FONT_DISPLAY, fontSize: 10, fontWeight: 900, color: '#cbd5e1' }}>2X</span>
        </div>
      )}

      {/* Bottom-Right Transparent Circular Sniper Actions: Reload (context-aware), Scope, Fire (All Draggable!) */}
      {((ammoInMag < 5 && ammoReserve > 0) || editingLayout) && (
        <DraggableMobileSlot
          id="sniperReload"
          size={54}
          active={isReloading}
          accent="#f5b82e"
          ariaLabel="Şarjör Değiştir"
          onTrigger={() => {
            soundEngine.unlock();
            if (!isReloading && ammoInMag < 5 && ammoReserve > 0) {
              haptics.uiTap();
              useGameStore.getState().startReload();
              audioManager.playSfx('reload', 0.72, 1.0, 0.02);
            }
          }}
        >
          <ReloadSvg size={22} />
          <span style={mobileMiniLabel}>{isReloading ? '...' : 'ŞARJÖR'}</span>
        </DraggableMobileSlot>
      )}

      <DraggableMobileSlot
        id="sniperScope"
        size={62}
        active={scoped}
        accent="#38bdf8"
        ariaLabel="Dürbün"
        onTrigger={() => {
          soundEngine.unlock();
          haptics.uiTap();
          useGameStore.getState().setScoped(!scoped);
        }}
      >
        <ScopeSvg size={26} />
        <span style={mobileMiniLabel}>{scoped ? `${zoomLevel.toFixed(0)}X` : 'DÜRBÜN'}</span>
      </DraggableMobileSlot>

      <DraggableMobileSlot
        id="sniperFire"
        size={72}
        active={true}
        accent="#ef4444"
        ariaLabel="Ateş Et"
        onTrigger={() => {
          soundEngine.unlock();
          inputState.sniperFireRequested = true;
        }}
      >
        <FireSvg size={32} />
        <span style={mobileMiniLabel}>ATEŞ</span>
      </DraggableMobileSlot>
    </div>
  );
};

function mobileCircleBtn(active: boolean, accent: string, size: number): React.CSSProperties {
  return {
    width: size,
    height: size,
    borderRadius: '50%',
    border: `1.5px solid ${active ? accent : 'rgba(255, 255, 255, 0.34)'}`,
    background: active
      ? `radial-gradient(circle at 32% 28%, ${accent}44, rgba(8, 12, 20, 0.42))`
      : 'rgba(8, 12, 20, 0.30)',
    backdropFilter: 'blur(6px)',
    WebkitBackdropFilter: 'blur(6px)',
    boxShadow: active ? `0 0 18px ${accent}55, inset 0 1px 0 rgba(255,255,255,0.22)` : 'inset 0 1px 0 rgba(255,255,255,0.16)',
    color: active ? accent : '#ffffff',
    fontFamily: UI_FONT_BODY,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    padding: 0,
    cursor: 'pointer',
    touchAction: 'none',
    transition: 'transform 0.1s ease, border-color 0.15s ease, background 0.15s ease',
  };
}

const mobileMiniLabel: React.CSSProperties = {
  fontFamily: UI_FONT_DISPLAY,
  fontSize: 9.5,
  fontWeight: 900,
  letterSpacing: '0.08em',
  lineHeight: 1,
  opacity: 0.92,
};
