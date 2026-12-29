import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { audioManager } from '../audio/AudioManager';
import { CharacterPreviewStrip } from './CharacterPreviewStrip';
import { UI_FONT_DISPLAY } from './uiTheme';

const FLAG_KEY = 'sg_nickname_set_v1';

function shouldPromptName(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') || params.get('party') || params.get('skipIntro')) return false;
  try {
    return localStorage.getItem(FLAG_KEY) !== '1';
  } catch {
    return false;
  }
}

export const WelcomeNameModal: React.FC = () => {
  const [open, setOpen] = useState<boolean>(() => shouldPromptName());
  const selectedCharacter = useGameStore((s) => s.selectedCharacter);
  const activeModal = useGameStore((s) => s.activeModal);
  // Starts completely EMPTY — zero pre-filled random name!
  const [draft, setDraft] = useState<string>('');

  // Hide behind CustomizeModal while player customizes appearance from the startup screen
  if (!open || activeModal === 'customize') return null;

  const submit = () => {
    const cleaned = draft.trim().toUpperCase().slice(0, 16);
    if (!cleaned) {
      audioManager.playSfx('ui_click', 0.4);
      return;
    }
    audioManager.unlock();
    audioManager.playSfx('ui_click', 0.6);
    useGameStore.getState().setPlayerName(cleaned);
    useGameStore.getState().setSelectedCharacter(selectedCharacter);
    try {
      localStorage.setItem(FLAG_KEY, '1');
    } catch {
      // ignore
    }
    setOpen(false);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(6, 10, 18, 0.86)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        pointerEvents: 'auto',
      }}
    >
      <div
        style={{
          width: 'min(480px, 92vw)',
          maxHeight: '94dvh',
          overflowY: 'auto',
          background: 'linear-gradient(160deg, rgba(18, 25, 42, 0.98) 0%, rgba(10, 14, 24, 0.98) 100%)',
          border: '2px solid rgba(250, 204, 21, 0.65)',
          borderRadius: 18,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.72)',
          padding: 'clamp(10px, 2.2vh, 22px) clamp(14px, 2.6vw, 24px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'clamp(8px, 1.6vh, 14px)',
          textAlign: 'center',
          color: '#f8fafc',
        }}
      >
        <div
          style={{
            fontFamily: UI_FONT_DISPLAY,
            fontSize: 'clamp(20px, 3.6vw, 30px)',
            fontWeight: 900,
            letterSpacing: '0.08em',
            lineHeight: 1.05,
          }}
        >
          SNIPER&apos;S <span style={{ color: '#facc15' }}>GATE</span>
        </div>

        {/* Empty Name Input */}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value.toUpperCase())}
          maxLength={16}
          placeholder="ADINI YAZ..."
          autoFocus
          style={{
            width: '100%',
            padding: 'clamp(7px, 1.4vh, 11px) 14px',
            borderRadius: 10,
            border: '2px solid rgba(56, 189, 248, 0.6)',
            background: 'rgba(6, 10, 18, 0.85)',
            color: '#ffffff',
            fontFamily: UI_FONT_DISPLAY,
            fontSize: 'clamp(16px, 2.6vw, 20px)',
            fontWeight: 900,
            letterSpacing: '0.1em',
            textAlign: 'center',
            outline: 'none',
          }}
        />

        {/* 3D Character Selection Strip (BOSS / CLAIRE / BIG VEGAS) */}
        <div style={{ width: '100%' }}>
          <CharacterPreviewStrip
            selectedCharacter={selectedCharacter}
            onSelect={(c) => useGameStore.getState().setSelectedCharacter(c)}
          />
        </div>

        {/* Bottom Actions: Customize Appearance OR Save & Enter Game */}
        <div style={{ display: 'flex', gap: 10, width: '100%' }}>
          <button
            type="button"
            onClick={() => {
              audioManager.unlock();
              audioManager.playSfx('ui_click', 0.5);
              useGameStore.getState().setActiveModal('customize');
            }}
            style={{
              flex: '0 0 auto',
              padding: 'clamp(8px, 1.5vh, 11px) 14px',
              borderRadius: 11,
              border: '1.5px solid rgba(250, 204, 21, 0.5)',
              background: 'rgba(250, 204, 21, 0.14)',
              color: '#facc15',
              fontFamily: UI_FONT_DISPLAY,
              fontSize: 'clamp(13px, 2vw, 16px)',
              fontWeight: 900,
              letterSpacing: '0.06em',
              cursor: 'pointer',
            }}
          >
            🎨 GÖRÜNÜM
          </button>

          <button
            type="button"
            onClick={submit}
            disabled={!draft.trim()}
            style={{
              flex: 1,
              padding: 'clamp(8px, 1.5vh, 11px) 18px',
              borderRadius: 11,
              border: 'none',
              background: draft.trim()
                ? 'linear-gradient(135deg, #f59e0b 0%, #facc15 100%)'
                : 'rgba(255,255,255,0.12)',
              color: draft.trim() ? '#090d16' : 'rgba(248,250,252,0.45)',
              fontFamily: UI_FONT_DISPLAY,
              fontSize: 'clamp(15px, 2.4vw, 19px)',
              fontWeight: 900,
              letterSpacing: '0.09em',
              cursor: draft.trim() ? 'pointer' : 'not-allowed',
              boxShadow: draft.trim() ? '0 8px 24px rgba(250, 204, 21, 0.35)' : 'none',
            }}
          >
            ONAYLA VE BAŞLA →
          </button>
        </div>
      </div>
    </div>
  );
};
