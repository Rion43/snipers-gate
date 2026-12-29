# Gameplay Audit Report — All 4 Modes

**Scope:** Movement, controls, cameras, hitboxes, and round transitions across Sniper/Runner, Sumo, ColorDrop, and Crown (`src/game/RunnerController.tsx`, `src/game/SniperController.tsx`, `src/game/tpsCamera.ts`, `src/modes/crown/CrownScene.tsx`, `src/modes/sumo/SumoScene.tsx`, `src/modes/colorDrop/ColorDropScene.tsx`, plus supporting arena/store files).

---

## P0 — Critical / High-Impact Bugs

### 1. ColorDrop: Inter-wave `rising` tiles kill AI bots & players mid-cascade
- **Location:** `src/modes/colorDrop/ColorDropScene.tsx:422-435`, `620-653`, `667-684`
- **Bug:** Between waves (`wavePhase === 'rising'`, 0.98s), newly regenerated fallen tiles start at `fallY = -4.2`. However, `useFrame` does not pause AI navigation during `'rising'`, so bots immediately sprint toward the next wave's `safeTiles` across tiles whose `fallY` is still `< -0.5`. Line `668` evaluates `hasFloor = tile && tile.state !== 'falling' && tile.fallY > -0.5` as `false`, causing bots (and early-moving players) to plummet through rising tiles to their death.
- **Fix:**
  - At `ColorDropScene.tsx:621`, guard bot movement/shove with `if (nextWavePhase !== 'running')` (or skip moving off the current tile while `nextWavePhase === 'rising'`).
  - At `ColorDropScene.tsx:668`, allow landing/standing on rising tiles once they approach floor level (`tile.state === 'rising' ? tile.fallY > -1.4 : tile.fallY > -0.5`) or prevent walking onto unrisen tiles during `'rising'`.

### 2. ColorDrop: Unfiltered keyboard/window-click listeners burn Shove & Ability on Frame 1
- **Location:** `src/modes/colorDrop/ColorDropScene.tsx:267-293`, `320`, `323-337`
- **Bug:**
  1. `onDown` (`267-271`) does not check `useGameStore.getState().phase === 'playing'` and omits `e.preventDefault()` on `Space`.
  2. `onMouseDown` (`286`) attaches to `window` instead of `gl.domElement`, so clicking HUD buttons triggers a Shove.
  3. Line `320` (`if (game.phase !== 'playing' || cd.matchFinished) return;`) and `323-337` (`roundPauseUntil`) never clear `colorDropInputs.punchRequested` / `abilityRequested` or `keysRef.current`. Any `Space`/`E`/`V`/`Q` pressed during menu/intro/pause fires Shove and burns the 14–22s ability on Frame 1 of play.
- **Fix:**
  - Destructure `gl` from `useThree()` at line `234` and attach `mousedown` to `gl.domElement`.
  - In `onDown` (`267-271`), return early if `useGameStore.getState().phase !== 'playing'` and call `e.preventDefault()` for `Space`.
  - At lines `320` and `323-337`, clear `colorDropInputs.punchRequested = false; colorDropInputs.abilityRequested = false;` (and `keysRef.current = {}` when `phase !== 'playing' || cd.matchFinished`).

### 3. Sniper: Camera FOV stays stuck at `10°–30°` telephoto zoom after match ends
- **Location:** `src/game/SniperController.tsx:145-156`, `394-399`
- **Bug:** Scoping lerps `camera.fov` down to `60 / zoomLevel` (`10°` at 6x). When the match ends (`phase === 'ended'`), `GameScene.tsx:203` unmounts `SniperController`, which exits pointer lock but never restores `camera.fov` to `62`. The end screen, menu orbit camera, and lobby stay stuck in telephoto zoom until the next `IntroCameraDirector` mounts.
- **Fix:** In `SniperController.tsx:145-156` unmount cleanup, add:
  ```ts
  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 62;
  persp.updateProjectionMatrix();
  ```

### 4. TPS Camera (`Crown`): `getFloorHeightAt` snaps camera onto overhead roof when walking under Throne Dais / Ramparts
- **Location:** `src/game/tpsCamera.ts:305-310`
- **Bug:** Line `306` calls `opts.world.getFloorHeightAt(camX, camZ, camY)` passing `camY` instead of `targetY`. When the player is on Tier 1 (`targetY = 0`) under the Tier 2 Throne Dais or Ramparts (`topY = 2.6`), `camY + STEP_HEIGHT (0.62) >= 2.6`, so `getFloorHeightAt` returns `2.6` and line `308` snaps `camY` up to `3.02` (on top of the roof), occluding the player underneath the solid marble deck.
- **Fix:** Change `tpsCamera.ts:306` from `getFloorHeightAt(camX, camZ, camY)` to `getFloorHeightAt(camX, camZ, targetY)` (and consider re-enabling `getCeilingHeightAt` in `CROWN_CAM_WORLD` at `CrownScene.tsx:40-43` so the camera smoothly ducks under the 2.15m vaulted ceiling).

### 5. Runner: Safe Gate escape trigger lacks `alive && !escaped` check (60Hz spam in multiplayer)
- **Location:** `src/game/RunnerController.tsx:284-293`
- **Bug:** The Safe Gate trigger checks `store.phase === 'playing'` and coordinates, but never checks `store.runners.local?.alive && !store.runners.local?.escaped`. In multiplayer (where `phase` remains `'playing'` after local runner escapes or dies), a dead or already-escaped runner within the gate zone fires `store.escapeRunner('local')`, `socketClient.sendEscape()`, and `soundEngine.playGateSuccess()` every frame.
- **Fix:** Add `store.runners.local?.alive && !store.runners.local?.escaped` to the `if` condition at `RunnerController.tsx:284-289`.

---

## P1 — Medium Bugs (Controls, Hitboxes, Physics, Round Resets)

### 6. Runner: Global `ecctrl` joystick stuck on match end + mobile Prone jump broken + abilities usable while dead/frozen
- **Location:** `src/game/RunnerController.tsx:129-144`, `155-211`
- **Bugs:**
  1. `resetJoystick()` and `releaseAllButtons()` are never called in an unmount/`phase !== 'playing'` cleanup `useEffect`. Holding the mobile joystick at match end leaves `ecctrl`'s global store stuck active on the next match.
  2. Mobile `inputState.jumpRequested` (`140-144`) does not auto-stand from Prone (unlike desktop `Space` at `82-84`), so tapping Jump while prone does nothing (`jumpVel = 0` at line `385`). Its `setTimeout` is also untracked on unmount.
  3. `useItemRequested` (`155-158`) and `chaosAbilityRequested` (`161-211`) run during `'slowmo'` and do not check `store.phase === 'playing' && store.freezeTimer <= 0 && store.runners.local?.alive && !store.runners.local?.escaped && !isFrozen`.
- **Fix:**
  - Add a cleanup `useEffect` calling `resetJoystick(); releaseAllButtons();` on unmount and when `phase !== 'playing'`.
  - Inside `if (inputState.jumpRequested)` (`140`), if `store.stance === 'prone'`, call `store.setStance('stand')` instead of `pressButton1()`. Track timeout ref and clear on unmount.
  - Gate lines `155` and `161` on `store.phase === 'playing' && store.freezeTimer <= 0 && Boolean(store.runners.local?.alive) && !store.runners.local?.escaped && !(store.runners.local?.frozenUntil && store.runners.local.frozenUntil > performance.now())`.

### 7. Sniper: Freeze Shot freezes corpses + hotkeys active during Chaos `freezeTimer` + stuck drag on blur
- **Location:** `src/game/SniperController.tsx:48-134`, `236-240`
- **Bugs:**
  1. At `236`, `if (freezeArmed && !isHeadshot)` runs *after* `store.damageRunner` (`226`), so a lethal body shot (`targetBefore.hp <= 1`) still freezes the dead body in an ice cube and displays `'BUZ KÜPÜ (2.5 SN)'` instead of `'ELENDİ'`.
  2. `onKeyDown` (`102-134`) does not check `s.freezeTimer > 0`, letting the Sniper waste Thermal Scan (`T`/`Q`) and Breath Hold (`Shift`) during the 5s Chaos freeze.
  3. `draggingRef.current` is never reset on `window.blur` (alt-tabbing while dragging sticks mouse look).
  4. `yawRef`/`pitchRef`/`boltTimerRef`/`reloadTimerRef`/`fireBufferRef` are not reset if `matchId` or `selectedMap` changes without unmounting.
- **Fix:**
  - Change line `236` to `if (freezeArmed && !isHeadshot && targetBefore.hp > 1)`.
  - Guard `onKeyDown` (`104`) with `if (s.phase !== 'playing' || s.freezeTimer > 0) return;` (or allow only scope/zoom during freeze) and add a `window` `blur` listener resetting `draggingRef.current = false`.
  - Add a `useEffect([matchId, selectedMap])` resetting aim/bolt/reload/buffer refs.

### 8. Crown: Fighter separation runs after wall/pillar/crate collision + Rampart Bounce Pads fall 5.5m short of Dais
- **Location:** `src/modes/crown/CrownScene.tsx:1221-1291`, `src/modes/crown/crownArena.ts:127-128`
- **Bugs:**
  1. Body separation (`1271-1291`) mutates `x, z` *after* `resolveElevationSlide` and `resolveArenaBoundsAndPillars` (`1221-1229`), allowing crowded fighters to be pushed outside `±PLAYER_CLAMP` or inside pillars/crates.
  2. `bounce-w` / `bounce-e` (`crownArena.ts:127-128`) launch at `vx = ±11.2, vy = 14.8` from `x = ±16.0`. With air drag `fric = 1.3`, total horizontal travel before descending to `y = 2.6` (`t = 1.14s`) is only `(11.2 / 1.3) * (1 - e^-1.48) ≈ 6.66m` (landing at `x = ±9.34`), falling **~5.5m short** of the Central Throne Dais (`x = ±3.8`).
- **Fix:**
  - Re-run `resolveArenaBoundsAndPillars` (and `resolveElevationSlide`) after the separation loop at `CrownScene.tsx:1291`.
  - Increase `bounce-w` / `bounce-e` `vx` in `crownArena.ts:127-128` from `±11.2` to `±19.5` (or reduce air drag while `trampolineCdUntil > now`).

### 9. Sumo: Round-end pause leaks queued inputs/lookDelta, freezes scene, and `startNextRound` keeps old `cameraShake`/`hitStopUntil`
- **Location:** `src/modes/sumo/SumoScene.tsx:358-372`, `473-478`; `src/modes/sumo/sumoStore.ts:249-274`
- **Bugs:**
  1. During `roundPauseUntil > 0` (`358-372`), `useFrame` returns immediately without clearing `sumoInputs.*` or `inputState.lookDeltaX/Y`, so clicks/keys/mouse deltas pressed during the 2.6s pause fire on Round 2 Frame 1.
  2. `sumoStore.ts:249-274` (`startNextRound`) does not reset `hitStopUntil: 0` or `cameraShake: 0`.
  3. At `SumoScene.tsx:478`, `target.stagger >= 0.7` is unreachable because line `473` clamps `target.stagger` to `0.65`.
- **Fix:**
  - Clear `sumoInputs.*`, `inputState.jumpRequested`, and `inputState.lookDeltaX/Y` inside `if (sumo.roundPauseUntil > 0)` (`358-372`), and clear `keysRef.current = {}` in `SumoScene.tsx:344-355` (and `CrownScene.tsx:739-748`).
  - Add `hitStopUntil: 0, cameraShake: 0` to `startNextRound()` in `sumoStore.ts:258-273`.
  - Change `target.stagger >= 0.7` to `target.stagger >= 0.6` at `SumoScene.tsx:478`.

---

## P2 — Polish / Minor Issues

- **ColorDrop (`ColorDropScene.tsx:655-685`):** No player-to-player body separation pass; bots targeting the same safe tile stack on identical `(x, z)` coordinates. Add a soft `0.72m` separation pass clamped to valid tiles.
- **Sumo (`SumoScene.tsx:703-716`):** `ice_trap` places ice 2.6m ahead without checking `crumblingArena.getGroundSupportAt(tx, tz)`, allowing floating ice discs over crumbled void. Fall back to `(local.x, local.z)` if ahead is `'void'`.
- **Runner (`RunnerAvatar.tsx:243-262`):** `bodyHitboxRef` (`r = 0.24`, top at `spineBone.y + 0.48`) overlaps the lower portion of `headHitboxRef` (`r = 0.20`), so chin shots can register as body hits instead of headshots. Lower `bodyHitboxRef` Y offset by `~0.08m` or shorten capsule length from `0.72` to `0.62`.
