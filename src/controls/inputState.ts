// Mutable, zero-allocation high-frequency input state for 60 FPS mobile & desktop controls.
export const inputState = {
  // Mobile virtual joystick (-1..1)
  moveX: 0,
  moveY: 0, // +1 = forward, -1 = backward
  autoSprint: false,
  jumpRequested: false,

  // Look deltas consumed each frame
  lookDeltaX: 0,
  lookDeltaY: 0,

  // Sniper fire trigger
  sniperFireRequested: false,

  // Runner item throw trigger
  useItemRequested: false,

  // Chaos Mode special ability trigger
  chaosAbilityRequested: false,

  // Local runner world position cache (for AI, medkit, pickups, HUD)
  localRunnerPos: [0, 1.2, 45] as [number, number, number],
  localRunnerYaw: Math.PI,
};

export function resetTransientInputs() {
  inputState.moveX = 0;
  inputState.moveY = 0;
  inputState.autoSprint = false;
  inputState.jumpRequested = false;
  inputState.lookDeltaX = 0;
  inputState.lookDeltaY = 0;
  inputState.sniperFireRequested = false;
  inputState.useItemRequested = false;
  inputState.chaosAbilityRequested = false;
}
