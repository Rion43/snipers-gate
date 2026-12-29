import React, { useEffect, useState } from 'react';
import { glassCard, UI_FONT_BODY, UI_FONT_DISPLAY } from './uiTheme';

export const LandscapeLock: React.FC = () => {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsPortraitMobile(isTouch && h > w && w < 900);
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  if (!isPortraitMobile) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'radial-gradient(circle at center, #131c31 0%, #070b14 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        fontFamily: UI_FONT_BODY,
        color: '#f8fafc',
      }}
    >
      <div
        style={{
          ...glassCard,
          padding: '32px 28px',
          maxWidth: 320,
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div
          style={{
            width: 88,
            height: 52,
            borderRadius: 14,
            border: '2.5px solid #38bdf8',
            background: 'rgba(56, 189, 248, 0.14)',
            boxShadow: '0 0 24px rgba(56, 189, 248, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: 24, color: '#38bdf8' }}>↻</span>
        </div>
        <h2
          style={{
            margin: 0,
            fontFamily: UI_FONT_DISPLAY,
            fontSize: 30,
            fontWeight: 900,
            letterSpacing: '0.08em',
            color: '#ffffff',
          }}
        >
          TELEFONU YAN ÇEVİR
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
          SNIPER&apos;S GATE 60 FPS dokunmatik kontrol için yatay (landscape) ekranda oynanır.
        </p>
      </div>
    </div>
  );
};
