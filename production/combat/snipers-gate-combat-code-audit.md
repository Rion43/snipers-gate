# Sniper's Gate — Combat Code Audit

**Auditor Role:** Gameplay Programmer (`team-combat` pass)  
**Scope (4 files inspected):**
- `src/store/gameStore.ts`
- `src/game/SniperController.tsx`
- `src/game/RunnerController.tsx`
- `src/modes/sumo/SumoScene.tsx`

---

## Executive Summary

| Severity | Count | Key Themes |
| --- | --- | --- |
| **CRITICAL** | 9 | 1-frame stale camera matrix on sniper raycasts; 9 uncleaned `setTimeout`s leaking across restarts/modes; 60Hz full-scene React re-render cascade in `SumoScene` & 8x 60Hz array allocations in `tickMatch`; state leaks in `startMultiplayerMatch`; `Ecctrl` rematch position leak; `Play Dead` instant self-cancel; knockback-cancel via Dash in Sumo |
| **HIGH** | 12 | Pointer lock trapped on match-end overlays; stuck WASD keys on window blur; eaten punch/dash/sniper inputs (no buffering); 18Hz `RunnerController` subtree re-renders & stale `performance.now()` render booleans; Chaos abilities usable while frozen; `URLSearchParams` parsed 60Hz; full-scene 30Hz raycast; Shockwave stale-runner/OOB push; Sumo 360° back-punch & double-hit dash+punch |
| **MEDIUM** | 9 | Frame-rate dependent recoil/FOV `lerp`; laser passes through clones; scope allowed mid-reload; `'kill'` VO played on non-lethal body hits; Freeze Shot shadows headshot feedback; `KeyC`/`KeyZ` repeat & `Ctrl+key` conflict; Sumo round-transition camera snap & stale `sumoInputs`; floating ice traps over crumbled tiles; bot AI fleeing into center void |
| **LOW** | 4 | 4cm visual vs network `feetY` offset mismatch; `medkit` missing guard; `candy`/`pool` crate/pickup fallback coordinates; `performance.now()` wall-clock timers drifting across tab switches |

---

## 1. `src/store/gameStore.ts`

### 1.1 [CRITICAL] 5 Uncleaned `setTimeout`s Leak State Across Matches & Clobber Overlapping Timers
- **Lines:** `688` (`thermal_pulse`), `918–926` (`triggerEmote`), `979–981` (`triggerBreathHold`), `988–990` (`triggerThermalScan`), `1262–1266` (`triggerSlowMoEnd`)
- **Bug:** None of these timeouts are tracked or cleared on `startSoloMatch`, `startMultiplayerMatch`, `startPartyMode`, or `returnToMenu`.
  - Spamming `triggerEmote` (line `918`) lets timer #1 cancel emote #2 early.
  - Chaos `thermal_pulse` (line `688`) and `triggerThermalScan` (line `988`) both mutate `thermalActive` with independent uncancelled 3s timers.
  - Restarting within 3s lets a stale timer kill `breathActive`/`thermalActive` or mutate `runners.local.emoting` in the new match.
- **Minimal Fix:** Convert duration flags to match-clock timers ticked in `tickMatch(dt)` (or track handles in a module-level map cleared on match start/exit):
```ts
// Module-level timer registry inside gameStore.ts
const activeTimers: Record<string, ReturnType<typeof setTimeout>> = {};
function scheduleStoreTimer(key: string, fn: () => void, ms: number) {
  if (activeTimers[key]) clearTimeout(activeTimers[key]);
  activeTimers[key] = setTimeout(() => {
    delete activeTimers[key];
    fn();
  }, ms);
}
export function clearAllStoreTimers() {
  for (const key of Object.keys(activeTimers)) {
    clearTimeout(activeTimers[key]);
    delete activeTimers[key];
  }
}
```
Call `clearAllStoreTimers()` at the top of `startSoloMatch`, `startMultiplayerMatch`, `startPartyMode`, and `returnToMenu`, and route lines `688`, `918`, `979`, `988`, `1262` through `scheduleStoreTimer('thermal' | 'emote' | 'breath' | 'slowmo', ...)`.

### 1.2 [CRITICAL] 8 Arrays Re-Allocated via `.filter()` Every Frame in `tickMatch` (60Hz React Re-Render Storm)
- **Lines:** `1214–1222`
- **Bug:** `smokes`, `decoys`, `tracers`, `impacts`, `killfeed`, `clones`, `popupBoxes`, and `shockwaves` are all passed through `.filter(...)` on every single tick (60Hz), creating 8 brand-new array references even when empty (`[]`). Every component subscribed to any of these slices re-renders 60 times/sec!
- **Minimal Fix:** Preserve array identity when nothing expired:
```ts
function pruneIfExpired<T>(arr: T[], keep: (item: T) => boolean): T[] {
  if (arr.length === 0) return arr;
  let changed = false;
  for (let i = 0; i < arr.length; i++) {
    if (!keep(arr[i])) { changed = true; break; }
  }
  return changed ? arr.filter(keep) : arr;
}
```
Use `pruneIfExpired(s.smokes, (sm) => now - sm.createdAt < sm.duration)` for all 8 arrays on lines `1214–1222`.

### 1.3 [CRITICAL] Severe State Leaks in `startMultiplayerMatch`, `startSoloMatch`, and `returnToMenu`
- **Lines:** `830–877` (`startMultiplayerMatch`), `506–557` (`startSoloMatch`), `879–887` (`returnToMenu`)
- **Bug:**
  - `startMultiplayerMatch` fails to reset 14 fields: `partyMode`, `introTimer`, `abilityReadyFlash`, `sniperBlindedUntil`, `sniperFreezeShotArmed`, `sniperRapidBoltUntil`, `sniperShockwaveArmed`, `clones`, `popupBoxes`, `shockwaves`, `chaosToast`, `hitmarker`, `sniperLaserVisible`, `runnerDistanceToGate`. A sniper who finished a solo match blinded or with an armed Freeze/Shockwave shot carries that exact buff/debuff into multiplayer!
  - `startSoloMatch` forgets `hitmarker: null` and `activeModal: 'none'`.
  - `returnToMenu` leaves `isReloading`, `isBolting`, `sniperBlindedUntil`, `sniperFreezeShotArmed`, `sniperShockwaveArmed`, `sniperRapidBoltUntil`, `clones`, `popupBoxes`, `smokes`, `decoys`, `tracers`, `impacts`, `killfeed`, `hitmarker`, `chaosToast`, `sniperLaserVisible`, `runners`, `freezeTimer`, `introTimer`, `alarmActive` populated.
- **Minimal Fix:** Extract a shared `createCleanMatchReset()` object containing all transient combat/Chaos/entity defaults and spread it into `startSoloMatch`, `startMultiplayerMatch`, and `returnToMenu`.

### 1.4 [CRITICAL] `finishReload` Lacks `isReloading` Guard
- **Lines:** `964–973`
- **Bug:** `finishReload()` unconditionally transfers ammo from `ammoReserve` into `ammoInMag` without checking `if (!s.isReloading) return;`. Any duplicate or stale reload callback silently tops up the magazine mid-combat.
- **Minimal Fix:**
```ts
finishReload: () => {
  const s = get();
  if (!s.isReloading) return;
  const needed = 5 - s.ammoInMag;
  const take = Math.min(needed, s.ammoReserve);
  set({ ammoInMag: s.ammoInMag + take, ammoReserve: s.ammoReserve - take, isReloading: false });
},
```

### 1.5 [HIGH] Frozen Runners Can Cast All 12 Chaos Abilities (Including Swap & Spring)
- **Lines:** `708` (`triggerChaosAbility`)
- **Bug:** `if (!local || !local.alive || local.escaped) return false;` does not check `local.frozenUntil && local.frozenUntil > now`. A runner frozen in an ice cube by Sniper's Freeze Shot can immediately teleport out via `swap`, launch via `spring`, or trigger `bubble`/`ghost`.
- **Minimal Fix:**
```ts
if (!local || !local.alive || local.escaped) return false;
if (local.frozenUntil && local.frozenUntil > now) return false;
```

### 1.6 [HIGH] `damageRunner` & `escapeRunner` Lack `phase === 'playing'` Guard
- **Lines:** `1011–1014`, `1077–1081`
- **Bug:** During the 2s `'slowmo'` phase (or `'ended'`), damage and escapes still mutate `runners` and push entries into `killfeed` after a winner is already decided.
- **Minimal Fix:** Add `if (s.phase !== 'playing') return;` at the top of both `damageRunner` and `escapeRunner`.

### 1.7 [MEDIUM] `popupbox` Spawns Along Stale Walk `rotationY` With No Bounds Clamp
- **Lines:** `792–804`
- **Bug:** `local.rotationY` is only updated at 18Hz when `speed > 0.2` (`RunnerController.tsx:325`). Turning the camera while stationary behind cover spawns the popup box in the *old walking direction* (potentially sideways or behind the player), and there is no `mapBounds` clamp.
- **Minimal Fix:** Pass an optional forward vector `(fx, fz)` from `RunnerController` (derived from camera yaw) into `triggerChaosAbility(aimDir?)` and clamp `position[0]`/`position[2]` to `getMapBounds(s.selectedMap)`.

### 1.8 [LOW] `consumeMedkit` Missing Guards & `candy`/`pool` Crate/Pickup Fallback Coordinates
- **Lines:** `931–940` (`consumeMedkit`), `322–366` (`createInitialCrates`, `createInitialPickups`)
- **Bug 1:** `consumeMedkit` does not check `if (!s.medkitAvailable || s.hp >= 2 || s.phase !== 'playing') return;`.
- **Bug 2:** `createInitialCrates` and `createInitialPickups` only branch on `'toyroom'` and `'kitchen'`, sending `'candy'` and `'pool'` into the wide `'classic'` fallback (`x = 12.5..17`, `x = ±14`). Verify these coordinates against `mapData.ts` (outside inspected file scope).

---

## 2. `src/game/SniperController.tsx`

### 2.1 [CRITICAL] Sniper & Laser Raycasts Use 1-Frame-Stale `camera.matrixWorld`
- **Lines:** `305–309`, `346`, `388–390`, `418–421`, `188–189`
- **Bug:** `camera.position.set(...)` and `camera.quaternion.setFromEuler(euler)` run inside `useFrame`, then `ray.setFromCamera(...)` runs immediately at line `389` (laser) and line `188` (`fireShot`). Three.js `Raycaster.setFromCamera` reads `camera.matrixWorld`, which is NOT updated until R3F renders *after* `useFrame`! On flick shots, the shot and laser evaluate against the **previous frame's aim direction**, causing missed flicks and crosshair-vs-bullet desync.
- **Minimal Fix:** Call `camera.updateMatrixWorld()` right after line `346`:
```ts
camera.quaternion.setFromEuler(_euler);
camera.updateMatrixWorld();
```

### 2.2 [CRITICAL] 3 Uncleaned `setTimeout`s (Bolt + Reload + Auto-Reload) Corrupt Subsequent Shots & Matches
- **Lines:** `104`, `156`, `168–178`
- **Bug:**
  1. None of the bolt (`120ms`/`950ms`) or reload (`1600ms`) timeouts are stored or cleared on unmount or phase change.
  2. Activating Chaos `rapid_bolt` (`gameStore.ts:692`) clears `isBolting: false` while an earlier `950ms` bolt timer is still pending; when that old timer fires, it plays the slow bolt SFX and prematurely clears `isBolting` on a *later* shot.
  3. Exiting mid-reload or mid-bolt fires `playBoltCycle()` / `playReload()` in the menu and calls `finishReload()` in the next match.
- **Minimal Fix:** Store `boltTimerRef` and `reloadTimerRef` in refs, wrap scheduling in `scheduleReload()` / `scheduleBolt()` helpers that clear prior timers before setting new ones, guard callbacks with `useGameStore.getState().phase === 'playing'`, and clear both refs in a cleanup `useEffect` (on unmount and when `phase !== 'playing'`).

### 2.3 [HIGH] Pointer Lock Trapped on End-Screen Overlay & Scope Allowed Mid-Reload / Freeze
- **Lines:** `43–48`, `87–91`, `100–125`, `136–146`
- **Bug 1:** `document.exitPointerLock?.()` only runs on unmount (line `137`), NOT when `phase` changes to `'slowmo'` or `'ended'`. If `SniperController` remains mounted behind the match-end overlay, the mouse cursor stays locked until the player presses Escape.
- **Bug 2:** Right-click (`43–48`), `KeyF` (`113`), and `Digit1–3` (`115–124`) allow setting `scoped: true` while `s.isReloading` is `true` (overriding `startReload()`'s `scoped: false`), and `KeyR`/`Shift`/`KeyT`/`KeyQ` work during `freezeTimer > 0`.
- **Bug 3:** `onWheel` (`87–91`) lacks `if (s.phase !== 'playing') return;`.
- **Bug 4:** No `pointerlockchange` listener to clear `draggingRef.current = false` when lock engages/releases, and `yawRef`/`pitchRef` are not reset on new match start.
- **Minimal Fix:**
```ts
useEffect(() => {
  if (phase !== 'playing') {
    draggingRef.current = false;
    inputState.lookDeltaX = 0;
    inputState.lookDeltaY = 0;
    inputState.sniperFireRequested = false;
    if (document.pointerLockElement === gl.domElement) {
      document.exitPointerLock?.();
    }
  }
  if (phase === 'intro') {
    yawRef.current = 0;
    pitchRef.current = -0.26;
  }
}, [phase, gl.domElement]);
```
And guard scope/reload/ability hotkeys with `if (s.freezeTimer > 0) return;` and `if (s.isReloading) return;` for scoping.

### 2.4 [HIGH] Per-Frame Allocations (60Hz/30Hz) & Full-Scene Recursive Raycast Every 33ms
- **Lines:** `188`, `191`, `340`, `372`, `389–391`, `402–406`
- **Bug:**
  - `new THREE.Euler(...)` (line `340`) and `MUZZLE_OFFSET.clone()` (line `372`) allocate every frame (60Hz).
  - `new THREE.Vector2(0, 0)` (lines `188`, `389`) and `new THREE.Vector3()` (lines `191`, `391`) allocate on every laser raycast (30Hz) and shot.
  - `ray.intersectObjects(scene.children, true)` (lines `189`, `390`) traverses every decorative mesh, light helper, particle, and viewmodel triangle in the entire scene 30 times/sec on CPU.
  - `store.setSniperLaser([x,y,z], [x,y,z], true)` (line `402`) triggers Zustand updates + 2 array allocations 30Hz even when aim is stationary.
- **Minimal Fix:** Hoist module-level scratch objects (`_euler`, `_muzzleWorld`, `_rayCenter`, `_hitPoint`, `_laserEnd`). Only call `store.setSniperLaser` when muzzle/end moved `> 0.01m` from last sent value. Tag raycastable root groups (or filter `scene.children` to exclude viewmodels/particles/sky) before calling `intersectObjects`.

### 2.5 [HIGH] Shockwave Shot Uses Stale `store.runners` Snapshot, Skips Direct Hits, & Pushes Out-Of-Bounds
- **Lines:** `150`, `272–288`
- **Bug:**
  1. `store.runners` is captured at line `150` *before* `store.damageRunner()` runs at line `224`. If the shockwave shot kills a runner, line `276` still sees `r.alive === true` and pushes the corpse.
  2. Line `280` (`d < 4.2 && d > 0.01`) applies zero push on a direct bullseye (`d <= 0.01`).
  3. Line `283` adds `(dx / d) * push` to `r.position` with zero `mapBounds` clamping or cover collision check — blasting bots inside solid cover or outside arena walls.
- **Minimal Fix:** Re-read `const latestStore = useGameStore.getState();`, clamp pushed `x`/`z` to `getMapBounds(latestStore.selectedMap)`, and use a fallback radial direction if `d <= 0.01`.

### 2.6 [HIGH] Eaten Shots Just Before Bolt Finishes (No Fire Buffer)
- **Lines:** `418–421`
- **Bug:** `inputState.sniperFireRequested` is cleared immediately even when `consumeShot()` returns `false` because `isBolting` has 30–80ms left. Players clicking cleanly in rhythm get silent duds.
- **Minimal Fix:** Store a `fireBufferUntilRef` (e.g. `110ms` window when `sniperFireRequested` arrives), attempt `fireShot` each frame while `performance.now() < fireBufferUntilRef.current`, and clear on success or when reloading/out of ammo.

### 2.7 [MEDIUM] Non-Lethal Body Hit Plays `'kill'` Voice Event; Freeze Shot Shadows Headshot Kills
- **Lines:** `230–244`
- **Bug 1:** Line `240` calls `audioManager.playVoiceEvent('kill')` on **every** body hit, including 2 HP -> 1 HP wounding shots! It should only fire when `targetBefore?.hp === 1`.
- **Bug 2:** Line `230` checks `if (freezeArmed)` before `else if (isHeadshot)` (`234`). If a Freeze Shot headshots and kills the target, `freezeRunner` silently no-ops (target is dead), while headshot VO, haptics, particles, and `'HEADSHOT'` hitmarker are suppressed in favor of `'BUZ KÜPÜ (2.5 SN)'`.
- **Minimal Fix:**
```ts
const killed = isHeadshot || targetBefore?.hp === 1;
if (isHeadshot) {
  audioManager.playVoiceEvent('headshot', 'headshot');
  haptics.headshot();
  emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'headshot');
  store.triggerHitmarker('headshot', 'HEADSHOT');
} else if (freezeArmed && !killed) {
  store.freezeRunner(ud.runnerId, 2500);
  soundEngine.playIceFreeze();
  store.triggerHitmarker('headshot', 'BUZ KÜPÜ (2.5 SN)');
} else {
  if (killed) audioManager.playVoiceEvent('kill');
  soundEngine.playBodyHit();
  emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'blood');
  store.triggerHitmarker('body', killed ? 'ELENDİ' : 'YARALI');
}
```

### 2.8 [MEDIUM] Laser Passes Through Decoy Clones & Frame-Rate Dependent Lerp
- **Lines:** `338`, `352`, `377`, `396`, `408`
- **Bug 1 (Line `396`):** Laser hit test omits `ud.cloneId` (present in `fireShot` at line `200`), so the red laser passes straight through Chaos clones, immediately giving them away. Add `|| ud.cloneId`.
- **Bug 2 (Lines `338`, `352`):** `Math.min(1, dt * 8)` and `Math.min(1, dt * 14)` are frame-rate dependent. Replace with `1 - Math.exp(-8 * dt)` and `1 - Math.exp(-14 * dt)`.
- **Bug 3 (Line `408`):** `laserEmitTimerRef.current += 0.033` ignores actual frame delta; accumulate `rawDelta` directly.

---

## 3. `src/game/RunnerController.tsx`

### 3.1 [CRITICAL] `Play Dead` Ability Instantly Self-Cancels on Activation Frame When Moving
- **Lines:** `158`, `261–263`
- **Bug:** If the runner triggers `playdead` while moving (`speed > 0.6`), line `158` sets `playDeadUntil = now + 4000`, and 100 lines later in the **exact same `useFrame`** (line `261`), `speed > 0.6` is still true — immediately wiping `playDeadUntil: 0` and wasting the entire ability cooldown!
- **Minimal Fix:** On `abId === 'playdead'`, zero horizontal velocity (`bodyForAb.setLinvel({ x: 0, y: lv.y, z: 0 }, true)`) AND add a 300ms grace period (`now > (playDeadUntil - 3700)`) before movement cancels Play Dead.

### 3.2 [CRITICAL] `<Ecctrl key={selectedMap}>` Fails to Reset Position on Same-Map Rematch
- **Lines:** `354–357`
- **Bug:** `Ecctrl` only keys on `selectedMap`. When replaying a solo runner match on the same map, if `RunnerController` remains mounted across `ended -> intro -> playing`, Rapier never teleports the body back to `[0, 1.15, mapBounds.runnerSpawnZ]`, stranding the player at their previous death/escape spot.
- **Minimal Fix:** Add a `matchId` counter in `gameStore` (incremented in `startSoloMatch`/`startMultiplayerMatch`) and use `key={`${selectedMap}-${matchId}`}`, OR reset `ecctrlRef.current.group.setTranslation({ x: 0, y: 1.15, z: mapBounds.runnerSpawnZ }, true)` + zero `linvel` when `phase` enters `'intro'`.

### 3.3 [HIGH] 18Hz Full-Subtree React Re-Renders + Render-Time `performance.now()` Booleans
- **Lines:** `39`, `49–50`, `128`, `309`, `328`
- **Bug:**
  1. `netSync` calls `store.updateRunner('local', ...)` 18 times/sec (even while standing still), and line `39` subscribes to `s.runners.local` — forcing `RunnerController`, `<Ecctrl>`, and `<RunnerAvatar>` to re-render 18 times/sec!
  2. Lines `49–50` compute `isSugar` and `isFrozen` from `performance.now()` during React render. They only ever clear because of the accidental 18Hz re-render spam; if `netSync` is ever skipped while idle, `isFrozen` would permanently lock controls!
  3. Lines `128` and `309` inside `useFrame` read render-time closure `isWounded` instead of `store.hp === 1`.
- **Minimal Fix:** Subscribe only to discrete scalar fields (`alive`, `escaped`, `sugarUntil`, `frozenUntil`), track `isSugar`/`isFrozen` expiration cleanly with a scheduled state toggle (or `tickMatch`), and only call `store.updateRunner('local', ...)` when position/yaw/speed actually changed (`> 0.01`). Inside `useFrame`, use `const woundedNow = store.hp === 1;`.

### 3.4 [HIGH] Per-Frame `URLSearchParams` Parsing & Array Allocations Inside `useFrame`
- **Lines:** `203–205`, `219`, `236`
- **Bug:**
  - Lines `203–205`: `new URLSearchParams(window.location.search).get('cam') === 'side'` runs 60 times/sec inside `useFrame`!
  - Line `219`: `inputState.localRunnerPos = [t.x, t.y, t.z]` allocates a new tuple 60Hz.
  - Line `236`: `const fountains = [[-5.5, -20], [5.5, -24]]` allocates 3 arrays every frame on Pool map.
- **Minimal Fix:** Hoist `IS_SIDE_CAM` and `POOL_FOUNTAINS` to module-level constants; mutate `inputState.localRunnerPos[0] = t.x; localRunnerPos[1] = t.y; localRunnerPos[2] = t.z;` in place.

### 3.5 [HIGH] Uncleaned Jump `setTimeout`, Double-Tap Cancel, & Actions Firing During `'slowmo'`
- **Lines:** `119`, `134–138`, `149–152`
- **Bug:**
  1. Line `137` (`setTimeout(() => releaseAllButtons(), 120)`) is never cleared on unmount and cancels a second jump tap within 120ms.
  2. During `'slowmo'`, line `119` allows execution to continue into lines `134` (`pressButton1`) and `151` (`throwTacticalItem()`), letting a buffered `E` press throw smoke/decoy after match end.
- **Minimal Fix:** Guard joystick, jump, item throw, and Chaos ability blocks with `if (store.phase === 'playing')`, and track/clear `jumpReleaseTimerRef` on re-press and unmount.

### 3.6 [HIGH] Chaos `swap` & `spring` Edge Cases (Wall-Clip, Stale Store Pos, Null-Body Cooldown Burn)
- **Lines:** `158–200`
- **Bug:**
  1. `store.triggerChaosAbility()` consumes cooldown at line `158` BEFORE checking `ecctrlRef.current?.group` (lines `164`, `172`).
  2. `swap` fallback (`others.length === 0`, line `191`) teleports straight to `cur.z - 9` with no obstacle/cover check (can clip into solid walls).
  3. `swap` hardcodes bot `y = 0` (`179`) and doesn't immediately sync `store.runners.local.position`, leaving a 55ms desync window.
- **Minimal Fix:** Check `if ((abId === 'spring' || abId === 'swap') && !ecctrlRef.current?.group) return;` before `triggerChaosAbility()`; immediately call `store.updateRunner('local', { position: [nx, ny, nz] })` after teleporting; preserve `Math.max(0, cur.y - 1.07)` for the swapped bot's `y`.

### 3.7 [MEDIUM] Keyboard `e.repeat` / `Ctrl+Shortcut` Conflicts, Wounded Camera Fighting, & Fountain Clock Desync
- **Lines:** `72–86`, `234`, `317`, `286` vs `327` vs `350`
- **Bug 1 (Lines `72–86`):** Missing `if (e.repeat) return;` — holding `C`/`Z` oscillates stance rapidly. `ControlLeft` triggers Prone on `Ctrl+R`/`Ctrl+C`/`Ctrl+Shift+I` unless guarded (or using `e.code === 'ControlLeft' && !e.shiftKey && !e.altKey`).
- **Bug 2 (Line `317`):** `camera.position.y += Math.sin(clock.elapsedTime * 7.5) * 0.035;` directly fights Ecctrl's camera follow damping every frame instead of modulating `camTargetPos` or applying a clean post-offset.
- **Bug 3 (Line `234`):** `fountainActive = (clock.elapsedTime % 5.5) < 3.0` uses R3F's global `clock.elapsedTime` (ticks during menu/intro) instead of match elapsed time (`120 - store.timeLeft`), risking visual-vs-push desync.
- **Bug 4 (Lines `286`, `327`, `350`, `378`):** `modelGroundOffset` (`-1.07`) is declared and unused; `avatarGroupRef` uses `-1.03` while `feetY` uses `t.y - 1.07` (4cm visual/network offset). Use `modelGroundOffset` consistently.

---

## 4. `src/modes/sumo/SumoScene.tsx`

### 4.1 [CRITICAL] 60Hz `useSumoStore.setState` Re-Renders Entire 962-Line Stadium Scene Every Frame
- **Lines:** `90–91`, `266–267`, `749`, `810–822`, `836–960`
- **Bug:** `SumoScene` subscribes to `fighters` and `icePatches` (lines `90–91`), and `useFrame` clones all fighters, `dashHitIds`, and `icePatches` and calls `useSumoStore.setState(...)` **60 times per second** (lines `266–267`, `810–822`). Every frame re-renders all static stadium geometry (marquee cylinder, 8 GLTF columns/banners, 4 volumetric spotlight beams, giant trophy, lights) + all fighter components + allocates dozens of objects/arrays.
- **Minimal Fix:**
  1. Extract lines `838–938` (all static stadium lights, meshes, columns, beams, trophy, `<CrumblingSumoArena />`) into `const SumoStadiumStatic = React.memo(...)` so it renders **once**.
  2. Move `<SumoFightersLayer />` into its own small subscriber component so `SumoScene` itself does NOT subscribe to `fighters` or `icePatches`.
  3. Better yet for 60 FPS mobile: mutate fighter physics in a ref inside `useFrame`, push direct transforms to avatar group refs, and only call `useSumoStore.setState` at ~15Hz or on discrete events (knockout, score, cooldown threshold, round end). *(Note: if doing ref-driven transforms, also drive `isIron`/`isGold` inside `useFrame` instead of `performance.now()` during render at line `48`.)*

### 4.2 [CRITICAL] Dash Cancels Knockback Stun (`inKb`) & Stacks With Punch for Double-Launch
- **Lines:** `465–488`, `612–632`
- **Bug 1:** Line `475` (`if (sumoInputs.dashRequested && nextDashCd <= 0)`) has **no `!inKb` check**. A player hit by a heavy 850ms Giant Glove knockback can immediately press Shift/Right-Click to overwrite `local.vx`/`local.vz` (`lines 483–484`) and negate 100% of knockback!
- **Bug 2:** Line `465` (`punchRequested`) has neither `!inKb` nor `local.dashUntil < now`, allowing the player to punch mid-dash for stacked `26.5 + 22.5` knockback on the same target in adjacent frames.
- **Bug 3:** Line `506` (`sumo_shockwave`) grants `local.vy = Math.max(local.vy, 4.2)` even while stunned/falling off the ring.
- **Minimal Fix:**
```ts
if (sumoInputs.punchRequested && nextPunchCd <= 0 && !inKb && local.dashUntil < now) { ... }
if (sumoInputs.dashRequested && nextDashCd <= 0 && !inKb) { ... }
```
And guard `sumo_shockwave` / `abilityRequested` with `&& !inKb` (or disallow recovery hop when `!local.grounded`).

### 4.3 [HIGH] Stuck Movement Keys on Window Blur & Pointer Lock Trapped on Match Victory
- **Lines:** `144–160`, `168–174`, `212–222`, `236–239`
- **Bug 1:** `keysRef.current` has no `blur` / `visibilitychange` reset. Alt-Tabbing while holding WASD permanently sticks the key to `true`, walking the player into the abyss.
- **Bug 2:** When `sumo.matchFinished` becomes `true` (line `237`), `document.exitPointerLock?.()` is never called, trapping the mouse cursor on the victory overlay.
- **Bug 3:** `onKeyDown` (`144–157`) lacks `if (e.repeat) return;` for discrete action keys (`Space`, `Shift`, `F/J`, `E/V/Q`).
- **Minimal Fix:** Add a `blur` listener resetting `keysRef.current = {}` and `draggingCamRef.current = false`; add `if (document.pointerLockElement === gl.domElement) document.exitPointerLock?.();` when `matchFinished` triggers (line `237`) and when `phase !== 'playing'`.

### 4.4 [HIGH] Eaten Punch/Dash Inputs (No Buffer), Stale Singleton `sumoInputs`, & Round-Transition Camera Snap
- **Lines:** `18–23`, `234–251`, `465–536`
- **Bug 1:** Lines `532–535` wipe `punchRequested`, `dashRequested`, `abilityRequested` every frame even if cooldown had 40ms remaining — no input buffer (unlike Jump's 120ms buffer).
- **Bug 2:** While `roundPauseUntil > 0`, `matchFinished`, `hitStopUntil > now`, or `!local.alive`, `inputState.lookDeltaX/Y` and `sumoInputs` are **never drained**. Moving the mouse during the 2.6s round pause or 58ms hit-stop causes violent camera whip-snap on the next active frame, and clicking while spectating triggers a phantom punch/dash on frame 1 of Round N+1!
- **Bug 3:** Module-level `sumoInputs` is never cleared on mount/unmount.
- **Bug 4:** Line `241` resets `camYawRef`/`camPitchRef` between rounds, but forgets `camInitRef.current = false`, causing `_smoothLook` to pan across the arena from the old spectate target.
- **Minimal Fix:** Drain `inputState.lookDeltaX = 0; inputState.lookDeltaY = 0;` and clear `sumoInputs` during `roundPauseUntil`, `matchFinished`, unmount, and when `!local.alive`; set `camInitRef.current = false` at line `241`; add `120ms` input buffer refs (`punchBufferUntilRef`, `dashBufferUntilRef`) mirroring Jump's buffer.

### 4.5 [MEDIUM] 360° Back-Punch Hitbox, Zero-Distance Collision Deadzone, Floating Ice Traps, & Suicidal Bot Pathing
- **Lines:** `356–358`, `520–528`, `552–592`, `721`, `941–955`
- **Bug 1 (Line `358`):** `dot > -0.25 || dist < 1.7` gives a 209° cone (comment claims 160°) PLUS a 1.7m **360° circle** that punches enemies standing directly behind the attacker's back! Tighten to `dot > 0.17 || (dist < 1.15 && dot > -0.15)` (~160° cone, tight close-range tolerance).
- **Bug 2 (Line `721`):** `if (d > 0.001 && d < minSep)` skips separation if two fighters share exact `(x, z)` (`d <= 0.001`). Use a fallback normal `(1, 0)` when `d <= 0.001`.
- **Bug 3 (Lines `520–528`, `941–955`):** Ice patches never check `crumblingArena.getGroundSupportAt(p.x, p.z) !== 'void'`, so they float in mid-air after tiles crumble away. Filter out patches over `'void'`.
- **Bug 4 (Lines `552–554`, `575`, `589–592`):** Bots fleeing crumbling tiles blindly target `(0, 0)` even if the center has crumbled to `'void'`, and `doPunch(bot, 0.9)` fires without orienting `bot.yaw` toward the target first.
- **Bug 5 (Line `138`):** `initMatch` `useEffect` depends on `[playerName, customization.color, totalRounds, camera]` — won't re-init on same-settings rematch if mounted, and would reset an active match if color changed.

### 4.6 [LOW] Wall-Clock `performance.now()` Timers Expire During Tab Switch
- **Lines:** `229`, `297–307`, `695`
- **Bug:** Buffs (`ironUntil`, `goldBeltUntil`, `icePatches.expiresAt`) and the 5s KO-credit window (`now - f.lastHitAt < 5000`, line `695`) use wall-clock `performance.now()`. Switching tabs for 5s expires active buffs and strips KO credit from an airborne victim.
- **Minimal Fix:** Accumulate a `simNowMsRef` (`+= dt * 1000`, using clamped `dt`) for all round-scoped Sumo combat timestamps.

---

## Prioritized Implementation Order

1. **`SniperController.tsx:346`** — Add `camera.updateMatrixWorld()` before raycasts (1-line fix, immediately fixes flick-shot accuracy).
2. **`gameStore.ts:1214–1222`** — Add `pruneIfExpired` helper in `tickMatch` (eliminates 8x 60Hz React re-render cascades across the whole app).
3. **`gameStore.ts` + `SniperController.tsx` + `RunnerController.tsx`** — Centralize & clean all 9 `setTimeout`s + add `isReloading` guard in `finishReload` + extract `createCleanMatchReset()` for `startMultiplayerMatch`/`returnToMenu`.
4. **`SumoScene.tsx`** — Memoize static stadium (`SumoStadiumStatic`) and isolate fighter layer from static scene; block Dash/Punch during `inKb`; add `blur` key reset, pointer-lock release on `matchFinished`, and `sumoInputs`/`lookDelta` drain during pauses.
5. **`RunnerController.tsx`** — Fix `Play Dead` instant self-cancel, key `<Ecctrl>` by `matchId`, hoist `URLSearchParams` & `POOL_FOUNTAINS`, guard frozen runners from casting Chaos abilities, and stop 18Hz `RunnerController` subtree re-renders.
6. **Polish & Accuracy Pass** — Fix Sniper `'kill'` VO on non-lethal body hits, Freeze Shot headshot priority, laser `ud.cloneId`, Shockwave stale-runner/bounds clamp, Sumo punch cone & floating ice traps, and exponential damping (`1 - Math.exp(-k * dt)`).

---

## Concerns / Cross-File Dependencies (Outside 4-File Scope)

- **`src/game/mapData.ts` (not inspected):** `createInitialCrates` (`gameStore.ts:322–347`) and `createInitialPickups` (`gameStore.ts:349–366`) fall through to `'classic'` coordinates (`x = 12.5..17`, `x = ±14`) for `'candy'` and `'pool'` maps — verify those coordinates fall inside `candy`/`pool` playable bounds.
- **GLTF / Scene Meshes (`ModelAsset.tsx` / `RunnerAvatar.tsx`, not inspected):** `SniperController.tsx:196,395` reads `hit.object.userData` directly on the intersected leaf `Mesh`; ensure all hitboxes/cover/clones stamp `userData` on every child mesh (or walk up `parent` chain on raycast hit) and consider a dedicated raycast target group to avoid 30Hz full-scene traversal.
- **`src/modes/sumo/sumoStore.ts` & `PartyHumanAvatar.tsx` (not inspected):** Moving Sumo fighter transforms to a ref-driven `useFrame` loop (eliminating 60Hz `useSumoStore.setState`) requires checking whether `PartyHumanAvatar` supports ref-based updates or throttled store snapshots.
- **Pool Map Fountain Visuals (not inspected):** Confirm whether the fountain visual jet cycle uses `clock.elapsedTime % 5.5` (matching `RunnerController.tsx:234`) or match elapsed time so both stay synchronized.
