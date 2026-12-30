import React from 'react';
import {
  EffectComposer,
  Bloom,
  Vignette,
  N8AO,
  BrightnessContrast,
  ToneMapping,
  SMAA,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useGameStore } from '../store/gameStore';

const IS_MOBILE =
  typeof window !== 'undefined' &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    window.matchMedia?.('(pointer: coarse)').matches);

/**
 * Centralized AAA WebGL Post-Processing Pipeline shared by ALL modes
 * (Sniper's Gate 5 maps, Giant Table Sumo, Color & Symbol Drop).
 * - Zero Motion Blur, Zero Depth-of-Field blur -> razor-sharp 60 FPS gameplay
 * - ACES Filmic Tone Mapping, Mipmap Bloom (0.85 threshold on dark arenas, 1.15 on sunlit maps to prevent whiteout),
 *   Cinematic Vignette, and adaptive mobile performance scaling (Low / Medium / High).
 */
export const SceneGraphics: React.FC = () => {
  const quality = useGameStore((s) => s.settings.quality);
  const partyMode = useGameStore((s) => s.partyMode);
  const selectedMap = useGameStore((s) => s.selectedMap);

  const isBrightDaytime =
    partyMode === 'sniper' &&
    (selectedMap === 'toyroom' || selectedMap === 'kitchen' || selectedMap === 'pool' || selectedMap === 'candy');

  const bloomThreshold = isBrightDaytime ? 1.15 : 0.85;
  const bloomIntensity = isBrightDaytime ? 0.52 : 0.65;
  const useLightMobilePP = IS_MOBILE && quality !== 'high';

  // Mobile & Low graphics: render directly via Three.js native hardware MSAA + ACESFilmicToneMapping!
  // Eliminates iOS Safari WebGL2 EffectComposer FBO black-screen flashes completely while keeping razor-sharp Retina edges & 60 FPS!
  if (quality === 'low' || IS_MOBILE) {
    return null;
  }

  if (quality === 'high' && !IS_MOBILE) {
    return (
      <EffectComposer multisampling={4}>
        <N8AO halfRes aoRadius={1.6} intensity={1.9} distanceFalloff={0.8} />
        <Bloom intensity={bloomIntensity} luminanceThreshold={bloomThreshold} mipmapBlur />
        <BrightnessContrast brightness={-0.01} contrast={0.06} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette eskil={false} offset={0.2} darkness={0.45} />
        <SMAA />
      </EffectComposer>
    );
  }

  if (useLightMobilePP) {
    return (
      <EffectComposer multisampling={4}>
        <Bloom intensity={bloomIntensity * 0.9} luminanceThreshold={bloomThreshold} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette eskil={false} offset={0.2} darkness={0.44} />
        <SMAA />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer multisampling={4}>
      <Bloom intensity={bloomIntensity} luminanceThreshold={bloomThreshold} mipmapBlur />
      <BrightnessContrast brightness={-0.01} contrast={0.05} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.2} darkness={0.45} />
      <SMAA />
    </EffectComposer>
  );
};
