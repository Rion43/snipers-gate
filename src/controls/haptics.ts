import { useGameStore } from '../store/gameStore';

function vibrate(pattern: number | number[]) {
  if (!useGameStore.getState().settings.hapticsEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers (e.g. iOS Safari)
    }
  }
}

export const haptics = {
  sniperShot: () => vibrate(45),
  headshot: () => vibrate([40, 45, 70]),
  woundedHeartbeat: () => vibrate([25, 90, 35]),
  uiTap: () => vibrate(12),
  crateBreak: () => vibrate([20, 30, 20]),
};
