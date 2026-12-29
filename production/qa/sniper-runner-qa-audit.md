# Sniper vs. Runner — End-to-End Match Lifecycle QA Audit

**Auditor:** QA Lead  
**Project:** `snipers-gate`  
**Scope:** End-to-end Sniper vs. Runner match lifecycle (`intro` → `playing` → `slowmo` → `ended` → replay/menu).  
**Files Inspected:** `src/store/gameStore.ts`, `src/game/GameScene.tsx`, `src/game/SniperLaser.tsx`, `src/ui/HUD.tsx`, `src/ui/IntroOverlay.tsx`, plus lifecycle dependencies (`RunnerController.tsx`, `SniperController.tsx`, `RunnerAI.tsx`, `SniperAI.tsx`, `TacticalItems.tsx`, `MobileControls.tsx`, `MapScene.tsx`, `App.tsx`).  
> **Note:** `src/ui/MatchEndOverlay.tsx` does not exist in this codebase; the Match End Overlay is rendered inline inside `src/ui/HUD.tsx:730-818`.

---

## Summary of Findings

| Severity | Count | Key Themes |
|---|---:|---|
| **S1 — Critical** | 3 | Intro `Space` skip fires wasted shot on frame 0; Sniper out-of-ammo softlock + misleading `[R] ŞARJÖR` UI; Pointer-lock fallback prevents Left-Click from ever firing |
| **S2 — High** | 7 | Safe Gate closes 2.4s early + 60Hz `playGateSuccess()` audio spam in `RunnerAI`; `escapeRunner`/`damageRunner` unguarded during `slowmo`; `runner_solo` AFK win via bot escape; Hitmarker frozen on Match End Overlay + wrong `"FINAL SHOT"` banner; Sniper can re-scope while reloading & waste abilities during Chaos freeze; Medkit channel reset by vertical capsule bob + zero UX prompt; `returnToMenu()` & `startSoloMatch()` leave stale world/laser/input state |
| **S3 — Medium** | 3 | `SniperLaser` recreates `CylinderGeometry` 30×/sec + zero-length quaternion edge case; HUD reload progress bar desyncs from `dt`-clamped reload timer; Multiplayer match-end has no Play Again / Return to Lobby path |

---

## S1 — Critical Findings

### 1. Pressing `Space` to Skip Intro Immediately Fires a Wasted Sniper Shot on Frame 0
- **Location:** `src/ui/IntroOverlay.tsx:73-78`, `src/game/SniperController.tsx:102-108`
- **Root Cause:** `SniperController` is already mounted during `phase === 'intro'` (`GameScene.tsx:207`) and has a `window` `keydown` listener for `Space` → `inputState.sniperFireRequested = true`. When the player presses `Space` to skip the intro (`ATLA [SPACE]`), `IntroOverlay.tsx:76` synchronously transitions `phase` to `'playing'` without calling `e.preventDefault()` or `e.stopImmediatePropagation()`. In the same event tick (or on key repeat), `SniperController`'s listener sees `phase === 'playing'` and fires a round immediately.
- **Exact Fix:**
  - `src/ui/IntroOverlay.tsx:73-78`: Guard against `e.repeat`, call `e.preventDefault()` and `e.stopImmediatePropagation()`, and defer `finishIntro()` by one frame (`requestAnimationFrame`) or track a short skip cooldown:
    ```ts
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        audioManager.playSfx('countdown_go', 0.6);
        requestAnimationFrame(() => useGameStore.getState().finishIntro());
      }
    };
    ```

### 2. Sniper Left-Click Can Never Fire If Pointer Lock Fails or Is Exited
- **Location:** `src/game/SniperController.tsx:59-73`
- **Root Cause:** On `mousedown` (button 0), `inputState.sniperFireRequested = true` is **only** set when `document.pointerLockElement === dom`. If pointer lock is blocked (sandboxed iframe, browser policy, or user pressed ESC and is using drag-aim fallback), Left-Click only sets `draggingRef.current = true` and **never fires**, while desktop help (`MobileControls.tsx:216`) tells players `LMB ATEŞ` and never mentions `Space`.
- **Exact Fix:**
  - `src/game/SniperController.tsx:59-73`: Track drag distance between `mousedown` and `mouseup`; if pointer lock is not active and pointer moved `< 6px` on click, trigger `inputState.sniperFireRequested = true` on `mouseup` (or allow click-to-fire when pointer lock failed).

### 3. Sniper Out-of-Ammo (`0 / 0`) Softlock & Misleading `[R] ŞARJÖR` Prompt
- **Location:** `src/store/gameStore.ts:1021-1036`, `src/game/SniperController.tsx:167-174`, `src/ui/HUD.tsx:679-687`
- **Root Cause:** When `ammoInMag === 0 && ammoReserve === 0`, the sniper cannot fire or reload, gets no dry-fire audio feedback, and sits helpless until the 120s timer expires or bots escape. Worse, `HUD.tsx:683` checks `ammoInMag <= 1` without checking `ammoReserve > 0`, so it keeps showing `[R] ŞARJÖR` when reserve ammo is `0`.
- **Exact Fix:**
  - `src/ui/HUD.tsx:683-687`: Show `MERMİ BİTTİ` when `ammoInMag === 0 && ammoReserve === 0`, and only show `[R] ŞARJÖR` when `ammoInMag <= 1 && ammoReserve > 0`.
  - `src/game/SniperController.tsx:167-174`: Play a dry-fire click SFX when `ammoInMag === 0 && ammoReserve === 0`.
  - `src/store/gameStore.ts:1021-1028` (Design escalation): Consider either slowly regenerating 1 emergency round every 8s when `0 / 0`, or ending the match after a short grace period if all runners are still alive and sniper has 0 rounds.

---

## S2 — High Findings

### 4. Safe Gate Closes 2.4s Early & `RunnerAI` Spams `playGateSuccess()` at 60Hz
- **Location:** `src/store/gameStore.ts:1157`, `src/game/RunnerController.tsx:296`, `src/game/RunnerAI.tsx:243-246`, `src/game/MapScene.tsx:820`
- **Root Cause:**
  1. `gateOpenRatio = nextTime / 30` (`gameStore.ts:1282`). Blocking escape at `gateOpenRatio <= 0.08` locks the Safe Gate at `timeLeft <= 2.4s`, while the HUD still counts `0:02`, `0:01` and `KAPI 8%..1%`. Players reaching the pad with 2s left lose unfairly.
  2. `RunnerAI.tsx:243-246` calls `store.escapeRunner(r.id)` and unconditionally calls `soundEngine.playGateSuccess()` **without** checking `store.phase === 'playing'` or `store.gateOpenRatio > 0.08`. Once the gate rejects escape (or during `slowmo`), every bot at the gate fires `playGateSuccess()` 60 times per second!
- **Exact Fix:**
  - `src/store/gameStore.ts:1153-1158`: Return a boolean from `escapeRunner` (or check `if (s.phase !== 'playing') return;` and change threshold to `s.gateOpenRatio <= 0.01` / `s.timeLeft <= 0`). Match `RunnerController.tsx:296` and `MapScene.tsx:820`.
  - `src/game/RunnerAI.tsx:243-246`: Gate both calls on `store.phase === 'playing' && store.gateOpenRatio > 0.01` (and only play SFX if `escapeRunner` succeeded).

### 5. `escapeRunner` & `damageRunner` Unguarded During `slowmo` — Post-Match State Mutation
- **Location:** `src/store/gameStore.ts:1087-1090, 1153-1158`, `src/game/RunnerAI.tsx:45`
- **Root Cause:** `RunnerAI` continues running during `phase === 'slowmo'` (`RunnerAI.tsx:45`), and neither `escapeRunner` nor `damageRunner` checks `if (s.phase !== 'playing') return;`. A bot can cross the Safe Gate during the 2s slow-mo after the local runner already died, setting `escaped: true`, posting a `KAÇTI` killfeed entry, and playing victory SFX during a Sniper win.
- **Exact Fix:**
  - `src/store/gameStore.ts:1089` & `1155`: Add `if (s.phase !== 'playing') return;` at the top of both `damageRunner` and `escapeRunner`.

### 6. `runner_solo` Win/Loss Inconsistency — AFK Player Wins If Any Bot Escapes at Timeout
- **Location:** `src/store/gameStore.ts:1321-1327`
- **Root Cause:** In `runner_solo`, if the local player dies, Sniper immediately wins (`gameStore.ts:1139-1142`), even if bots escaped. However, if the local player sits AFK in spawn until `timeLeft === 0`, `tickMatch` checks `Object.values(s.runners).some((r) => r.escaped)` — so a bot escaping hands the AFK player a victory (`KAÇANLAR KAZANDI`).
- **Exact Fix:**
  - `src/store/gameStore.ts:1321-1327`: In `runner_solo`, require `s.runners.local?.escaped` for a Runner win on timeout:
    ```ts
    const runnersWon =
      s.mode === 'runner_solo'
        ? Boolean(s.runners.local?.escaped)
        : Object.values(s.runners).some((r) => r.escaped);
    ```

### 7. Slow-Mo Killcam & Match End Overlay Glitches (Frozen Hitmarker, Wrong `"FINAL SHOT"` Banner, Scope Cut)
- **Location:** `src/ui/HUD.tsx:159, 248, 704-728`, `src/game/GameScene.tsx:70`
- **Root Cause:**
  1. `MatchLoop` (`GameScene.tsx:70`) stops calling `tickMatch` on `phase === 'slowmo'`, so `hitmarker` is never pruned. Because `HUD.tsx:248` renders `{role === 'sniper' && hitmarker && ...}` without checking `phase === 'playing'`, the final hitmarker (`HEADSHOT`/`ELENDİ`) stays permanently frozen in the center of the Match End Overlay!
  2. `HUD.tsx:704-728` hardcodes English `"FINAL SHOT"` for **all** `slowmo` endings, including Safe Gate escapes and timer expiration (where no shot occurred) in an otherwise Turkish UI.
  3. When `phase` enters `slowmo`, `HUD.tsx:159` immediately hides the black scope vignette while `SniperController.tsx:401` keeps the camera locked at telephoto 6× FOV, causing a jarring visual pop.
- **Exact Fix:**
  - `src/ui/HUD.tsx:248`: Guard hitmarker with `role === 'sniper' && hitmarker && (phase === 'playing' || phase === 'slowmo')`, and clear `hitmarker: null` in `gameStore.ts:1340` when transitioning `slowmo` → `ended`.
  - `src/ui/HUD.tsx:725`: Localize and contextualize banner text (e.g., `winner === 'runners' ? 'KAÇIŞ BAŞARILI!' : timeLeft <= 0 ? 'SÜRE DOLDU!' : 'SON ATIŞ!'`).
  - `src/ui/HUD.tsx:159`: Keep scope reticle visible during `slowmo` (`(phase === 'playing' || phase === 'slowmo')`) OR smoothly un-scope in `triggerSlowMoEnd` (`scoped: false`).

### 8. Sniper Can Re-Scope While Reloading & Waste Cooldowns During 5s Chaos Freeze
- **Location:** `src/game/SniperController.tsx:49-57, 102-134`, `src/controls/MobileControls.tsx:701`, `src/store/gameStore.ts:1018`
- **Root Cause:**
  1. `setScoped(true)` (`gameStore.ts:1018`) does not check `isReloading`. After `startReload()` forces `scoped: false`, the sniper can immediately right-click or press `F`/`1`/`2`/`3` (or tap Scope on mobile) to re-enter 6× zoom while reloading, bypassing the reload vulnerability window.
  2. `SniperController`'s `onMouseDown` and `onKeyDown` only check `phase === 'playing'`, not `freezeTimer > 0`. During the 5-second Chaos Roulette freeze, pressing `T`/`Q` or `Shift` wastes the 25s Thermal / 8s Breath cooldowns, and right-clicking opens the scope overlay behind the roulette.
  3. Pressing `R` during the 0.92s bolt cycle plays `bolt_cycle` SFX on top of `reload` SFX (`SniperController.tsx:328-331`).
- **Exact Fix:**
  - `src/store/gameStore.ts:1018`: `setScoped: (scoped) => set((s) => ({ scoped: scoped && !s.isReloading && s.freezeTimer <= 0 }))`.
  - `src/game/SniperController.tsx:49, 104`: Add `|| store.freezeTimer > 0` early return to `onMouseDown` and `onKeyDown`.
  - `src/game/SniperController.tsx:328`: Guard bolt SFX with `!store.isReloading`.

### 9. Medkit Channeling Cancelled by Vertical Capsule Bob + Zero Player Affordance
- **Location:** `src/game/TacticalItems.tsx:37, 54-76`, `src/ui/HUD.tsx:463-496`
- **Root Cause:**
  1. `TacticalItems.tsx:59` computes `instSpeed` using **3D** distance (`playerPos.distanceTo(prevPosRef.current) / dt`), including vertical `py`. Because `Ecctrl` uses a spring-damped floating capsule (`springK={2.4}`), toggling Crouch/Prone or stepping onto the 0.16m medkit plinth causes brief vertical velocity spikes `> 0.45 m/s` that immediately reset `medkitProgress` to `0` (`TacticalItems.tsx:70`).
  2. When a runner is wounded (`hp === 1`) and approaches the medkit while moving, there is **no HUD prompt** explaining that you must stand still for 2.4s to heal, so players walk over the medkit expecting instant pickup and think it's broken.
- **Exact Fix:**
  - `src/game/TacticalItems.tsx:59`: Compute horizontal-only speed (`Math.hypot(px - prevPosRef.current.x, pz - prevPosRef.current.z) / dt`), increase tolerance to `< 0.75 m/s`, and decay `medkitProgress` smoothly or require 2 consecutive moving frames instead of instant 1-frame reset.
  - `src/ui/HUD.tsx:463`: When `hp === 1 && medkitAvailable` and player is within ~4m of medkit with `medkitProgress === 0`, display a crisp prompt: `İYİLEŞMEK İÇİN SABİT DUR (2.4 SN)`.

### 10. Restart / Replay & `returnToMenu()` Leave Stale World, Laser, and `inputState` Data
- **Location:** `src/store/gameStore.ts:546-600, 945-961`, `src/game/SniperAI.tsx:86-90`, `src/game/TacticalItems.tsx:36`
- **Root Cause:**
  1. `returnToMenu()` (`gameStore.ts:945-961`) does not reset `alarmActive`, `gateOpenRatio`, `introTimer`, `freezeTimer`, `sniperLaserVisible`, `sniperBlindedUntil`, `chaosToast`, `medkitProgress`, `crates`, `smokes`, `decoys`, `tracers`, `impacts`, or `killfeed`. Returning to the menu during the final 30s leaves the red alarm light flashing and blast doors shut in the menu background.
  2. `startSoloMatch()` (`gameStore.ts:546-600`) sets `sniperLaserVisible: !isRunner` without resetting `sniperLaserStart` / `sniperLaserEnd`, causing a 33ms flash of the previous match's laser beam on replay/map switch.
  3. `inputState.localRunnerPos` is not reset to the new spawn `[0, 1.2, bounds.runnerSpawnZ]` in `startSoloMatch()`, so on frame 1 of a replayed match, `TacticalItems` and `SniperAI` can read the previous match's end position (e.g., near a pickup or the Safe Gate).
- **Exact Fix:**
  - `src/store/gameStore.ts:945-961`: Reset `alarmActive: false`, `gateOpenRatio: 1`, `introTimer: 0`, `freezeTimer: 0`, `sniperLaserVisible: false`, `sniperBlindedUntil: 0`, `chaosToast: null`, `medkitProgress: 0`, `crates: createInitialCrates(get().selectedMap)`, `smokes: []`, `decoys: []`, `tracers: []`, `impacts: []`, `killfeed: []`.
  - `src/store/gameStore.ts:591`: Reset `sniperLaserStart` to `bounds.sniperTowerPos`, `sniperLaserEnd` to `[0, 0, 10]`, and reset `inputState.localRunnerPos = [0, 1.2, bounds.runnerSpawnZ]` in `startSoloMatch`.

---

## S3 — Medium Findings

### 11. `SniperLaser` Reallocates `CylinderGeometry` 30×/sec & Unchecked Zero-Length Vector
- **Location:** `src/game/SniperLaser.tsx:16-17, 26-27`, `src/game/SniperController.tsx:452`
- **Root Cause:** Passing `transform.len` directly into `<cylinderGeometry args={[0.011, 0.014, transform.len, 6]} />` forces R3F to dispose and recreate a GPU geometry buffer on every 30Hz laser update. Additionally, if `a.distanceTo(b) === 0`, `dir` is zero-length and `setFromUnitVectors` can produce invalid rotation. Also, `SniperController.tsx:452` leaves the laser visible during `freezeTimer > 0` (Chaos Roulette).
- **Exact Fix:**
  - `src/game/SniperLaser.tsx:26-27`: Use unit height `<cylinderGeometry args={[0.011, 0.014, 1, 6]} />` and set `scale={[1, transform.len, 1]}` on `<mesh>`. Guard `dir` with `if (dir.lengthSq() < 1e-6) dir.set(0, -1, 0); else dir.normalize();`.
  - `src/game/SniperController.tsx:452`: `const laserVis = !store.isReloading && store.phase === 'playing' && store.freezeTimer <= 0;`.

### 12. HUD Reload Bar Desyncs From Actual Reload Timer Under Low FPS
- **Location:** `src/ui/HUD.tsx:92`, `src/game/SniperController.tsx:342-347`
- **Root Cause:** `HUD.tsx:92` calculates `reloadRatio` from wall-clock `(performance.now() - reloadStartedAt) / 1600`, while `SniperController.tsx:344` decrements `reloadTimerRef` using clamped `dt = Math.min(rawDelta, 0.05) * timeScale`. At `< 20 FPS`, the HUD bar reaches 100% before the gun can actually fire.
- **Exact Fix:** Store `reloadProgress` (or decrement a store `reloadRemaining` timer in `tickMatch(dt)`) so HUD and weapon logic share one single source of truth.

### 13. Multiplayer Match End Overlay Has No Rematch / Return-to-Lobby Flow
- **Location:** `src/ui/HUD.tsx:788-815`
- **Root Cause:** `TEKRAR OYNA` is hidden for `mode === 'multiplayer'`, leaving only `ANA MENÜ` (which drops players out of their room instead of returning to the lobby).
- **Exact Fix:** Add a `LOBİYE DÖN` button for `mode === 'multiplayer'` (or emit a rematch request for the host) so multiplayer groups don't have to recreate room codes after every round.

---

## QA Regression Verification Checklist (Post-Fix)
- [ ] Skip intro with `Space` as Sniper → `ammoInMag` remains `5/19`, no shot fired on frame 0.
- [ ] Block/exit Pointer Lock as Sniper → Left-Click still fires cleanly without needing `Space`.
- [ ] Deplete Sniper ammo to `0 / 0` → HUD shows `MERMİ BİTTİ` (not `[R] ŞARJÖR`) + dry-fire click plays.
- [ ] Run to Safe Gate at `0:01` (`KAPI 3%`) → Runner escapes cleanly; bots at closed gate do not spam audio.
- [ ] Die in `runner_solo` while a bot is near Safe Gate → no post-death bot escape during `slowmo`.
- [ ] Stay AFK in `runner_solo` while bots escape until `0:00` → Sniper wins (no free AFK win).
- [ ] Win via headshot, Safe Gate escape, and timeout → correct localized slow-mo banner; no frozen hitmarker on Match End Overlay.
- [ ] Press `R` as Sniper → cannot re-scope until reload completes; cannot trigger Thermal/Breath during 5s Chaos freeze.
- [ ] Take 1 body hit, crouch near Medkit → channel completes smoothly in 2.4s without resetting; prompt visible when nearby.
- [ ] Return to Menu during final 30s alarm → menu background has no flashing alarm, gate is open, crates reset, and replaying on a new map shows zero stale laser flash.
