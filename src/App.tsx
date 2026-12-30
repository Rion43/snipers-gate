import React, { useEffect, useState } from 'react';
import { GameScene } from './game/GameScene';
import { MainMenu } from './ui/MainMenu';
import { HUD } from './ui/HUD';
import { MobileControls } from './controls/MobileControls';
import { LandscapeLock } from './ui/LandscapeLock';
import { IntroOverlay } from './ui/IntroOverlay';
import { SumoHUD } from './modes/sumo/SumoHUD';
import { ColorDropHUD } from './modes/colorDrop/ColorDropHUD';
import { CrownHUD } from './modes/crown/CrownHUD';
import { CustomizeModal } from './ui/CustomizeModal';
import { VoiceStudioModal } from './ui/VoiceStudioModal';
import { LoadingOverlay } from './ui/LoadingOverlay';
import { WelcomeNameModal } from './ui/WelcomeNameModal';
import { useGameStore } from './store/gameStore';
import { audioManager } from './audio/AudioManager';
import { socketClient } from './net/socketClient';

export function App() {
  const [hudScale, setHudScale] = useState(1);

  useEffect(() => {
    const updateHudScale = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 1024 || h <= 520) {
        // Proportionally scales pure-DOM HUDs to fit ANY phone (iPhone SE, 13, 16 Pro Max, Android) cleanly!
        setHudScale(Math.max(0.72, Math.min(1, Number(Math.min(w / 960, h / 460).toFixed(3)))));
      } else {
        setHudScale(1);
      }
    };
    updateHudScale();
    window.addEventListener('resize', updateHudScale);
    window.addEventListener('orientationchange', updateHudScale);
    return () => {
      window.removeEventListener('resize', updateHudScale);
      window.removeEventListener('orientationchange', updateHudScale);
    };
  }, []);

  useEffect(() => {
    socketClient.warmupServer();
    // Auto-unlock & preload all 34 studio CC0 SFX + auto-fullscreen in mobile landscape on first tap!
    const tryEnterFullscreen = () => {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (document.fullscreenElement) return;
      const isMobileLandscape = window.innerWidth <= 1024 && window.innerWidth > window.innerHeight;
      if (!isMobileLandscape) return;
      try {
        if (docEl.requestFullscreen) {
          docEl.requestFullscreen().catch(() => {});
        } else if (docEl.webkitRequestFullscreen) {
          docEl.webkitRequestFullscreen();
        }
        window.scrollTo(0, 1);
      } catch {
        // iOS Safari requires Add to Home Screen (manifest display: fullscreen)
      }
    };
    const onFirstGesture = () => {
      audioManager.unlock();
      tryEnterFullscreen();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    const onOrient = () => {
      if (window.innerWidth > window.innerHeight && window.innerWidth <= 1024) {
        window.scrollTo(0, 1);
        window.addEventListener('pointerdown', tryEnterFullscreen, { once: true, passive: true });
      }
    };
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        const s = useGameStore.getState();
        if (s.activeModal !== 'none') {
          s.setActiveModal('none');
        } else if (s.phase === 'playing' || s.phase === 'intro' || s.phase === 'ended') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          if (s.mode === 'multiplayer') socketClient.leaveRoom();
          s.returnToMenu();
        }
      }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    // Bulletproof iOS Safari / Chrome pinch-zoom & double-tap zoom lock (preserves multi-touch gameplay!)
    const onGesture = (e: Event) => e.preventDefault();
    let lastTouchEnd = 0;
    const onTouchEnd = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      // Never swallow rapid taps on interactive buttons/tabs/inputs (iOS Safari cancels click if touchend calls preventDefault!)
      if (target?.closest('button, a, input, textarea, select, [role="button"]')) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onGlobalKey);
    window.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('gesturestart', onGesture, { passive: false });
    document.addEventListener('gesturechange', onGesture, { passive: false });
    document.addEventListener('gestureend', onGesture, { passive: false });
    window.addEventListener('orientationchange', onOrient);
    document.addEventListener('touchend', onTouchEnd, { passive: false });
    return () => {
      window.removeEventListener('orientationchange', onOrient);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      window.removeEventListener('keydown', onGlobalKey);
      window.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('gesturestart', onGesture);
      document.removeEventListener('gesturechange', onGesture);
      document.removeEventListener('gestureend', onGesture);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mapParam = params.get('map');
    if (mapParam === 'classic' || mapParam === 'toyroom' || mapParam === 'kitchen' || mapParam === 'pool' || mapParam === 'candy') {
      useGameStore.getState().setSelectedMap(mapParam);
    }
    const partyParam = params.get('party');
    if (partyParam === 'sumo' || partyParam === 'colorDrop' || partyParam === 'crown') {
      useGameStore.getState().startPartyMode(partyParam);
    }
    if (params.get('chaos') === '1') {
      useGameStore.getState().setChaosMode(true);
    }
    const modalParam = params.get('modal');
    if (modalParam === 'customize' || modalParam === 'voiceStudio') {
      useGameStore.getState().setActiveModal(modalParam);
    }
    const mode = params.get('autostart');
    if (mode === 'sniper') {
      useGameStore.getState().startSoloMatch('sniper_solo');
    } else if (mode === 'runner') {
      useGameStore.getState().startSoloMatch('runner_solo');
      const stance = params.get('stance');
      if (stance === 'crouch' || stance === 'prone') {
        useGameStore.getState().setStance(stance);
      }
    }
    if (params.get('skipIntro') === '1' || params.get('freeze') !== null) {
      useGameStore.setState({ phase: 'playing', introTimer: 0 });
    }
    const freezeParam = params.get('freeze');
    if (freezeParam !== null && !Number.isNaN(Number(freezeParam))) {
      useGameStore.setState({ freezeTimer: Math.max(0, Number(freezeParam)) });
    }
  }, []);

  const hideUI = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hideUI') === '1';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: '#090d16',
      }}
    >
      <GameScene />
      {!hideUI && (
        <>
          {/* Pure-DOM HUD layer (zIndex: 25 ABOVE MobileControls' zIndex: 16 joystick/look zones so YUMRUK/ATIL/ÖZELLİK/MENÜ buttons NEVER get swallowed!) */}
          <div style={{ position: 'fixed', inset: 0, zIndex: 25, pointerEvents: 'none', zoom: hudScale }}>
            <HUD />
            <SumoHUD />
            <ColorDropHUD />
            <CrownHUD />
            <IntroOverlay />
          </div>
          <MobileControls />
          <MainMenu />
          <CustomizeModal />
          <VoiceStudioModal />
          <LoadingOverlay />
          <WelcomeNameModal />
          <LandscapeLock />
        </>
      )}
    </div>
  );
}

export default App;
