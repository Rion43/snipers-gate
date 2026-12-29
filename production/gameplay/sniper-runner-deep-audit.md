# Sniper vs. Runner — Deep Gameplay Audit

**Scope:** `RunnerController.tsx`, `RunnerAvatar.tsx`, `RunnerAI.tsx`, `SniperController.tsx`, `SniperAI.tsx`, `TacticalItems.tsx`, `ChaosEntities.tsx` (cross-checked against `gameStore.ts`, `mixamoLoader.ts`, `inputState.ts`).

---

## P0 — Critical Gameplay & Player-Repelling Bugs

### 1. Sniper Left-Click Cannot Fire Without Pointer Lock
- **Location:** `src/game/SniperController.tsx:59-73`
- **Issue:** Left-click only sets `inputState.sniperFireRequested = true` when `document.pointerLockElement === dom`. If Pointer Lock is denied (iframes, Safari/embedded views) or exited via `Esc`, Left-Click enters drag-aim mode and **never fires** — leaving players unable to shoot with the mouse.
- **Fix:** Track pointer-down coordinates (`downPosRef`) and fire on `mouseup` when `!document.pointerLockElement && Math.hypot(dx, dy) < 6` (click without drag), while still requesting Pointer Lock on canvas click.

### 2. AI Sniper Kills Runners Through Solid Cover & Mid-Air Jumps
- **Location:** `src/game/SniperAI.tsx:192-196`
- **Issue:** Hit detection checks only 2D horizontal distance `Math.hypot(shotEnd.x - runnerPos.x, shotEnd.z - runnerPos.z) < 0.85` against `actualEnd`, ignoring `Y` and ignoring whether `laserHits` actually hit the runner or a wall in front of them. Runners hugging thin cover (crates, 1m Pop-Up Boxes) or Spring-jumping 5m overhead still get hit and killed.
- **Fix:** Store the first hit's `userData.runnerId` during the laser/shot raycast (or cast a dedicated shot ray at `shotEnd` direction) and only damage `target` if the ray's first blocking hit is `ud.runnerId === target.id` (or if `shotEnd.distanceTo(targetCenter) < hitRadius` AND unobstructed).

### 3. Bot Brains Persist Across Matches — Bots Ignore Cover on Match 2+
- **Location:** `src/game/RunnerAI.tsx:39`, `68-92`
- **Issue:** `brainsRef.current` is keyed by `bot-1..bot-7` and never cleared when `matchId` or `selectedMap` changes. On rematch or map change, `brain.wpIndex` stays at the final Safe Gate waypoint from the previous match, so bots ignore all cover waypoints and sprint straight at the gate.
- **Fix:** Subscribe to `matchId` and `selectedMap` and add a `useEffect(() => { brainsRef.current = {}; }, [matchId, selectedMap]);`.

### 4. Smoke Clouds & Shockwave Rings Freeze at Spawn Size (Never Animate)
- **Location:** `src/game/TacticalItems.tsx:122-125`, `src/game/ChaosEntities.tsx:93-112`
- **Issue:** Both components compute `age = (performance.now() - createdAt) / duration` inside JSX render instead of `useFrame`. Neither subscribes to a 60Hz state slice, so Smoke Clouds stay stuck at `scale = 0.25` (~1.1m tiny puff instead of 4.5m cloud) and Shockwave Rings stay frozen at `radius = 0.6m` until pruned.
- **Fix:** Extract `<SmokeCloudMesh>` and `<ShockwaveRingMesh>` child components that update `meshRef.current.scale` / material opacity smoothly inside `useFrame` (zero React re-renders).

### 5. Shadow Clones Desync From Store, Walk Through Walls, and Limp With Blood Puddles
- **Location:** `src/game/ChaosEntities.tsx:9-24`, `30-46`, `src/game/SniperAI.tsx:71-74`
- **Issue:**
  1. `RunningClone` updates `posRef.current` locally without syncing back to `store.clones`, so `SniperAI` aims at and shoots the **empty spawn point** while magically popping the distant clone.
  2. `RunningClone` never checks `phase === 'playing'` / `freezeTimer > 0` and never calls `resolveObstacleCollisions` — clones phase straight through walls and crates.
  3. Line 40 passes `hp: 1` to `RunnerAvatar`, triggering `isWounded = true`: every clone spawns a glowing crimson blood puddle under its feet and plays the `0.72x` limping `walk` animation while sliding at `6.8 m/s`.
- **Fix:** Set `hp: 2` on the clone's `RunnerAvatar` prop; gate `useFrame` on `store.phase === 'playing' && store.freezeTimer <= 0`; call `resolveObstacleCollisions` each frame; write live clone positions to a shared mutable map (e.g. `inputState.clonePositions[clone.id]`) that `SniperAI` reads.

### 6. Headshot Hitbox Stolen by Overlapping Body Capsule
- **Location:** `src/game/RunnerAvatar.tsx:243-262`, `291-313`
- **Issue:** Standing `bodyHitboxRef` (`radius = 0.24m`, half-height `0.60m`, centered at `spineBone.y - 0.12 ≈ 1.03m`) extends up to `y ≈ 1.63m`, overlapping the lower half of `headHitboxRef` (`radius = 0.20m`, `y = 1.43..1.83m`). From the elevated Sniper Tower angle, the wider body capsule intercepts rays aimed at the jaw/lower head, turning clean headshots into body shots.
- **Fix:** Lower/shorten the body capsule to `args={[0.23, 0.56, 6, 10]}` with offset `_boneWorld.y - 0.20` (top at `y ≈ 1.44m`, flush below the head sphere) and raise `headHitboxRef` offset to `_boneWorld.y + 0.10`.

---

## P1 — High-Impact Gameplay, Control & Animation Flaws

### 7. Mobile Players Cannot Tap Jump to Stand Up From Prone (+ `setTimeout` Leak)
- **Location:** `src/game/RunnerController.tsx:82-84`, `144-148`, `393`
- **Issue:** Desktop `Space` auto-stands from Prone, but mobile `inputState.jumpRequested` skips `store.setStance('stand')` and does nothing because `jumpVel` is `0` while prone. Also uses an uncleaned `setTimeout(() => releaseAllButtons(), 120)` that can cancel rapid jumps or fire post-unmount.
- **Fix:** In `if (inputState.jumpRequested)`: if `store.stance === 'prone'`, call `store.setStance('stand')` and return; replace `setTimeout` with a `jumpReleaseTimerRef` ticked in `useFrame`.

### 8. Swap Teleport & Decoy Throw Ignore Walls and Map Bounds
- **Location:** `src/game/RunnerController.tsx:118-123`, `199-206`
- **Issue:**
  - `swap` fallback (when no alive bots exist) teleports the player `9m` forward without checking `resolveObstacleCollisions`, allowing teleportation directly inside solid cover/walls.
  - `throwTacticalItem` projects Decoy `13m` forward with zero bounds clamping or obstacle check, throwing decoys into the void outside the arena.
- **Fix:** Run `resolveObstacleCollisions` on the `swap` destination before `setTranslation`; clamp Decoy landing point to `[bounds.minX + 1, bounds.maxX - 1]` / `[bounds.safeGateZ + 1, bounds.maxZ - 1]` and raycast/clamp against obstacles.

### 9. Play Dead Allows Sliding Corpse & Hotkeys Work While Frozen/Dead
- **Location:** `src/game/RunnerController.tsx:74-93`, `207-210`, `395`
- **Issue:** During Play Dead's 480ms grace window, holding movement keys slides the lying-down corpse across the floor. Also, `onKeyDown` (`C`, `Z`, `E`, `G`) doesn't guard against `isFrozen`, `!local.alive`, or `local.escaped` — frozen runners can still throw items, change stance, and emote.
- **Fix:** Guard `onKeyDown` with `if (!local?.alive || local.escaped || (local.frozenUntil && local.frozenUntil > performance.now())) return;`. Zero horizontal velocity while `performance.now() < playDeadGraceUntilRef.current`.

### 10. Sniper Can Scope During Reload, Bolt Overlaps Reload, & State Leaks Across Matches
- **Location:** `src/game/SniperController.tsx:24-33`, `52-57`, `102-134`, `188-191`, `239-245`
- **Issue:**
  1. Right-click, `F`, and `1`/`2`/`3` allow scoping immediately while `isReloading` is true, bypassing `startReload`'s `scoped: false`.
  2. `onKeyDown` lacks `s.role !== 'sniper'`; `KeyR` lacks `s.freezeTimer <= 0 && !s.isBolting` and routes through `soundEngine.playReload()` instead of `audioManager.playSfx('reload', ...)`.
  3. `yawRef`, `pitchRef`, `boltTimerRef`, `reloadTimerRef`, and `fireBufferRef` never reset on `matchId` change.
  4. `sniperShockwaveArmed` is consumed even when shooting empty sky (`140m` miss); `Shockwave` displacement (lines `298-303`) skips `resolveObstacleCollisions` (pushing bots into walls) and pushes `< 0.4m` are ignored by `RunnerAI.tsx:87`.
- **Fix:** Block scoping when `s.isReloading`; add `useEffect` on `matchId` to reset all sniper refs; guard `KeyR` with `!s.isBolting && s.freezeTimer <= 0` and use `audioManager.playSfx`; only consume `sniperShockwaveArmed` when hitting a surface/entity (`hits.length > 0`) and run `resolveObstacleCollisions` on pushed runners.

### 11. AI Sniper Thermal Scan Is 100% Cosmetic + Timers Never Reset + RNG One-Shots
- **Location:** `src/game/SniperAI.tsx:15-21`, `47-51`, `77-127`, `199`
- **Issue:**
  1. `SniperAI` triggers `thermalActive` every 25s with the comment `forces player to go Prone!`, but the target loop never checks `store.thermalActive` — the AI still cannot see through cover, making the mechanic fake.
  2. `thermalTimerRef`, `lockTimerRef`, `fireCooldownRef`, `aimPointRef` never reset on `matchId` change (Thermal Scan can fire at `t = 0s` on Match 2).
  3. Line `199` rolls a `22%` RNG instant-kill headshot on standing runners regardless of aim/evasion.
- **Fix:** Reset all refs in `useEffect(..., [matchId])`; if `store.thermalActive`, allow `SniperAI` to track (aim laser toward, without shooting through walls) non-prone runners behind cover so going Prone actually breaks tracking; replace RNG headshots with a fair skill check (only headshot if runner is stationary `speed < 0.4` while standing).

### 12. Audio Spam When Bots Reach Closed Gate & Bots Outrun Human Player by 26%
- **Location:** `src/game/RunnerAI.tsx:190`, `243-246`, `254-261`
- **Issue:**
  1. Line `243` omits `store.gateOpenRatio > 0.08`, calling `soundEngine.playGateSuccess()` **60 times/sec** for every bot at a closed gate.
  2. Bots move at `6.4 m/s` (stand) / `4.2 m/s` (crouch) vs human `5.08 m/s` / `3.36 m/s` (`RunnerController.tsx:59` has `* 0.82`, `RunnerAI` does not).
  3. Dead/frozen bots still execute `store.updateRunner` every 120ms (lines `254-261`), causing unnecessary React re-renders.
- **Fix:** Add `&& store.gateOpenRatio > 0.08` to line `243`; apply `* 0.82` to `RunnerAI` `baseSpeed`; move `shouldSyncStore` inside `if (r.alive && !r.escaped && !botFrozen)`.

### 13. Hat Floats Over Runner's Back in Prone/Crouch + Chaos Visuals Can Stick On
- **Location:** `src/game/RunnerAvatar.tsx:146-152`, `275-280`
- **Issue:**
  1. `HatAttachment` sits at static `[0, yOffset, 0]`, whereas Mixamo's prone animation shifts `headBone` forward along `+Z` (~0.65m), leaving the hat floating over the runner's lower back.
  2. `isBubble`, `isSugar`, `isPlayDead`, `isFrozen`, `isGhost` are evaluated via `performance.now()` during React render rather than toggled via refs in `useFrame` — if a runner stops triggering store updates, expired visual meshes stay visible.
- **Fix:** Attach a `hatGroupRef` synced to `headBone` in `useFrame` (just like `headHitboxRef`); toggle `visible` on Bubble/Sugar/Stars/Ice/Hat/NameTag refs inside `useFrame` using `frameNow`.

### 14. Medkit Channeling Reset by Vertical Capsule Bounce
- **Location:** `src/game/TacticalItems.tsx:40-61`
- **Issue:** `instSpeed` uses 3D `playerPos.distanceTo(prevPosRef.current) / dt`, so Ecctrl's vertical spring settle/crouch bounce can spike `instSpeed >= 0.45` and wipe `medkitProgress` back to `0`. Also missing `local.alive && !local.escaped` guard on pickups & medkit.
- **Fix:** Use 2D horizontal speed `Math.hypot(px - prevPosRef.current.x, pz - prevPosRef.current.z) / dt` and guard with `if (!local?.alive || local.escaped) return;`.

---

## P2 — Performance, Polish & Feel Improvements

1. **Full-Scene Raycast Bottleneck (`SniperAI.tsx:101, 149`, `SniperController.tsx:196, 440`):** `ray.intersectObjects(scene.children, true)` traverses every mesh in the scene up to **240+ times/sec** in `runner_solo`. **Fix:** Maintain a lightweight raycast target group/array (`raycastTargets`) containing only cover, crates, popupBoxes, smoke, clones, and runner hitboxes, and throttle `SniperAI` LOS scans to 15Hz.
2. **Sniper Viewmodel Snaps (`SniperController.tsx:411-420`):** `reloadDip` and `boltTilt` jump instantaneously on state toggle. **Fix:** Exponentially damp `reloadDipRef` and `boltTiltRef` with `1 - Math.exp(-14 * dt)`.
3. **Wounded Camera Sway Fights Ecctrl (`RunnerController.tsx:335-337`):** Additive `camera.position.y += ...` conflicts with Ecctrl's camera update order. **Fix:** Apply wounded sway to `camTargetPos` or via a small camera-shake offset ref after Ecctrl.
4. **Animation Speed Hysteresis & Material Disposal (`RunnerAvatar.tsx:51-120`, `194`, `209`, `298`):** Add hysteresis (`> 0.35 / < 0.15` for idle/move, `> 4.6 / < 4.0` for walk/run), scale `headHitboxRef` instead of recreating `<sphereGeometry>` on prone toggle, and dispose cloned `bodyMats` in a cleanup `useEffect`.
5. **Foot Hover (`RunnerController.tsx:305`, `369`, `397`):** `modelGroundOffset` (`-1.07`) is computed but unused; lines `305`/`397` hardcode `-1.03`, causing a 4cm hover. **Fix:** Use `modelGroundOffset` (`-1.07`) consistently.
6. **Bots Crouch in the Open Under Laser (`RunnerAI.tsx:189`):** When `underThreat`, moving bots slow down to crouch in the open instead of sprinting to cover. **Fix:** Keep `stand` (or sprint `1.2x`) while moving under threat, and only `prone`/`crouch` once paused behind cover.
