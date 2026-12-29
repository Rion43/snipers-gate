# Sniper's Gate — Cross-Mode Combat Feel, Mechanics & Balance Audit

**Author:** Game Designer (`team-combat` pass)  
**Target Platform:** Mobile-first Landscape + PC 3D Web Party Game  
**Audited Files:**
- `src/game/SniperController.tsx`
- `src/game/RunnerAvatar.tsx`
- `src/modes/sumo/SumoScene.tsx`
- `src/modes/colorDrop/ColorDropScene.tsx`

---

## Executive Summary & Design Goals (MDA + SDT Lens)

Sniper's Gate thrives on three distinct party-game aesthetics:
1. **Sniper vs. Runners** — *Challenge + Tension + Cat-and-Mouse Suspense* (asymmetric predator/prey readability).
2. **Giant Table Sumo** — *Sensation + Physical Comedy + Escalating Mastery* (weighty knockback arcs, clutch saves, chaotic ring-outs).
3. **Color & Symbol Drop** — *Panic + Micro-Tactics + Game-Show Disruption* (readable scramble windows punctuated by surgical shoves).

Across all three modes, the core loop foundations are already strong, but the code audit uncovered **six high-impact mechanical/math bugs** and **targeted feel & balance gaps** that currently blunt skill expression and fairness:
- **Sniper:** `RunnerAvatar` applies a world-space delta to local hitbox coordinates (desyncing prone/crouch headshots whenever the runner rotates), dead corpses continue eating bullets, raw `setTimeout` timers break slow-mo/round transitions, recoil blinds high-zoom follow-through, and body shots falsely trigger `'kill'` voice lines.
- **Sumo:** A single unbuffed punch currently launches rivals **~11.3m** across a ~10m-radius Dohyo (instant 1-tap ring-outs from center), `punch` uses a `209°` cone + `2.95m` range, Dash hard-overwrites knockback velocity (canceling knockback), Jump-Punch has zero aerial identity, and `sumo_shockwave` / `iron_body` dominate the ability pool.
- **Color Drop:** Walk-speed clamping + heavy `10.46/s` drag immediately deletes shove velocity (reducing the intended "1.2-tile shove" to **`0.21 tiles / 0.61m`** against bots — and breaking Power Shove & Hop Dash equally), Anti-Push silently whiffs instead of punishing aggressors, and the `0.35s` tile-shake telegraph lacks audio/foot-radius grace.

---

## 1. Mode 1: Sniper vs. Runners (`SniperController.tsx`, `RunnerAvatar.tsx`)

### 1.1 Critical Hitbox, Raycast & Stance Fairness Fixes

| Issue | Exact Location | Root Cause | Surgical Fix |
|---|---|---|---|
| **Prone/Crouch Headbox World-vs-Local Desync** | `RunnerAvatar.tsx:241-261` | Computes `(_boneWorld - _rootWorld) * invS` (world-space delta) and writes it into `headHitboxRef.position` / `bodyHitboxRef.position` (children of `rootRef`). When a parent group rotates the avatar by `runner.yaw`, the forward bone offset during **prone** (~0.8m) or **crouch** (~0.35m) is rotated a *second* time — placing the head hitbox sideways or behind the visual head. | Replace delta math with `rootRef.current.worldToLocal(_boneWorld.clone())` (reuse scratch `_localBone` vector) for both `headBone` and `spineBone`. Handles arbitrary yaw AND `rootRef.scale` (Mini Mode) with zero drift. |
| **Corpses Eat Live Bullets** | `SniperController.tsx:218-248`, `RunnerAvatar.tsx:291-308` | Dead runners keep raycastable `headHitboxRef`/`bodyHitboxRef` meshes; `fireShot` hits `ud.runnerId` without checking `targetBefore?.alive`, blocking shots at live runners behind them and firing blood/voice/hitmarkers on corpses. | Guard in `SniperController.tsx:218`: `const targetBefore = store.runners[ud.runnerId]; if (!targetBefore || !targetBefore.alive || targetBefore.escaped) continue;`. Also set `visible={runner.alive}` / disable raycast layer on dead hitboxes. |
| **Play Dead Upright Body Hitbox** | `RunnerAvatar.tsx:198-199, 260` | `bodyHitboxRef.rotation.x` checks only `runner.stance === 'prone'`, ignoring `framePlayDead` (which plays `death_body` lying flat). Result: invisible upright capsule floats above a Play Dead runner. | Change line 260 to: `bodyHitboxRef.current.rotation.x = (runner.stance === 'prone' || framePlayDead) ? Math.PI / 2 : 0;`. |
| **Downward Ray Body-Blocks-Head Occlusion** | `SniperController.tsx:195-248` | Shooting steeply downward (`pitch` down to `-1.12 rad`) at crouching/running/prone targets causes the `0.24m` body capsule to register slightly closer than the `0.17m` head sphere, stealing deserved headshots. | **Same-Runner Head Priority:** When ray hits a live runner's `body` at distance `d_body`, scan forward through `hits` (stopping at solid cover/crate/popupBox) for a `head` hit on the **same `runnerId`** within `d_head <= d_body + 0.35m`. If found, promote to `head`. |
| **Mobile Headshot Sizing & Ant Mode Floor** | `RunnerAvatar.tsx:165, 296` | `0.17m` head sphere is ~6–10 CSS px at 60m on mobile; Ant Mode (`0.45x` scale) shrinks head radius to `0.076m` (sub-pixel frustration). | Increase base head sphere radius **`0.17m -> 0.20m`** (keep body capsule `0.24m x 0.72m`). When `runner.stance === 'prone'`, scale `headHitboxRef` to `1.10` (`0.22m`) to offset steep perch foreshortening. In Ant Mode (`frameMini`), visually scale model to `0.50` while counter-scaling hitboxes to **`0.68` effective scale** (`min head radius ~0.136m`). |
| **False `'kill'` Voice Line on Non-Lethal Body Hit** | `SniperController.tsx:240` | `audioManager.playVoiceEvent('kill')` fires unconditionally on every body hit, even when `targetBefore.hp === 2` (`YARALI`). | Gate behind lethality: `if ((targetBefore?.hp ?? 0) <= 1) audioManager.playVoiceEvent('kill');`. |

> **Keep & Protect:** `RunnerAvatar.tsx:136-142` keeps prone runners completely invisible to Thermal Scan. This is textbook **intransitive balance** (Thermal > Smoke/Cover > Prone > Thermal). Fixing the prone hitbox ensures prone is a tactical stealth counter, not accidental headshot invulnerability.

---

### 1.2 Scope Sway, Recoil Recovery & Zoom Feel (`SniperController.tsx`)

#### Scope Sway Formula
- **Current (`lines 334-336`):** Constant `swayAmt = 0.004` rad regardless of zoom (`2x`/`4x`/`6x`), pure periodic `sin(1.45t)` / `sin(2.9t)`, instantaneous snap to `0` on Breath Hold or unscope.
- **Upgrade:** Zoom-scaled organic breathing + exponentially damped blend (`swayBlendRef`) so pressing Breath Hold steadies smoothly over ~120ms without reticle teleportation:
  ```ts
  const targetSwayBlend = store.scoped && !store.breathActive ? 1.0 : 0.0;
  swayBlendRef.current += (targetSwayBlend - swayBlendRef.current) * (1 - Math.exp(-11 * dt));
  const swayAmt = swayBlendRef.current * (0.0020 + 0.00055 * store.zoomLevel);
  // 2x -> 0.0031 rad | 4x -> 0.0042 rad | 6x -> 0.0053 rad
  const swayYaw   = (Math.sin(t * 1.35) + 0.35 * Math.sin(t * 0.68 + 1.4)) * swayAmt;
  const swayPitch = (Math.sin(t * 2.70) * 0.55 + 0.25 * Math.cos(t * 1.12)) * swayAmt;
  ```

#### Zoom-Aware Recoil & Frame-Rate Independent Recovery
- **Current (`lines 164, 338, 341`):** Fixed `0.085 rad` (`4.87°`) kick knocks a `6x` scope (`10°` FOV) **97% off-screen**, hiding tracer impact; uses non-exponential `lerp(..., dt * 8)`; zero horizontal kick or roll; zero FOV punch.
- **Upgrade:**
  - **Recoil Kick on Shot:**
    ```ts
    const kickPitch = store.scoped
      ? 0.042 / Math.sqrt(Math.max(1, store.zoomLevel * 0.5)) // 2x: 0.042 | 4x: 0.030 | 6x: 0.024
      : 0.068;
    recoilPitchRef.current = kickPitch;
    recoilYawRef.current   = (Math.random() - 0.5) * kickPitch * 0.34;
    recoilRollRef.current  = (Math.random() < 0.5 ? -1 : 1) * 0.016;
    fovPunchRef.current    = store.scoped ? 1.4 / Math.sqrt(store.zoomLevel * 0.5) : 2.6;
    ```
  - **Recovery (exponential damping):**
    ```ts
    const recDamp = 1 - Math.exp(-9.5 * dt);
    recoilPitchRef.current *= (1 - recDamp);
    recoilYawRef.current   *= (1 - recDamp);
    recoilRollRef.current  *= (1 - Math.exp(-12.0 * dt));
    fovPunchRef.current    *= (1 - Math.exp(-16.0 * dt));
    ```
  - **Result:** Even at `6x` zoom, the rifle kicks a crisp ~25–30% of viewport height so the shot feels thunderous while the sniper can **still watch the yellow headshot spark or blood mist land** within 0.15s (Flow micro-feedback rule).

---

### 1.3 Bolt-Action Cadence, Reload Feel & Laser Readability (`SniperController.tsx`)

1. **Replace `setTimeout` with Frame-Clock Timers (`lines 104, 156, 168-178`):**
   - Track `boltTimerRef` (`0.95s` normal / **`0.36s`** Rapid Bolt — raised from `0.12s` which broke recoil recovery and dumped a 5-round mag in 0.48s) and `reloadTimerRef` (`1.60s`) inside `useFrame` using `dt` (scaled by `timeScale` and cleared cleanly on phase exit/unmount).
   - **Bolt Audio Sync:** Trigger `soundEngine.playBoltCycle()` at **`0.24s` post-shot** (right as recoil settles and the bolt handle visually lifts), NOT at `0.95s` when bolting ends!
   - **Fire Input Buffer (`150ms`):** Store `fireBufferUntilRef = performance.now() + 150` when the player clicks/taps during the final frames of bolting or reloading so rhythmic bolt-action shots never drop on mobile or PC.
   - **Damped Viewmodel & Scoped Cadence Feedback (`lines 362-369`):** Replace binary `store.isReloading ? -0.22 : 0` snaps with exponential interpolation (`1 - Math.exp(-14 * dt)`). During bolting while scoped, apply a subtle `-0.014 rad` camera roll tilt peak at `t = 0.28s–0.55s` so the player *feels* the bolt cycle even with the 3D viewmodel hidden.
   - **Unscoped PC Click Fallback (`lines 50-64`):** Track `pointerDownPos`; if Pointer Lock fails/isn't active and `mouseup` occurs with `< 5px` drag delta, trigger fire so mouse-only browser users aren't forced onto `Space`.
2. **Laser Clarity & Cat-and-Mouse Telegraph (`lines 385-416`):**
   - **Fix Clone Leak (`line 396`):** Add `ud.cloneId` to the laser stopper check (`ud.isSmoke || ud.isCover || ud.runnerId || ud.crateId || ud.popupBoxId || ud.cloneId`) so the laser stops on decoy clones instead of passing through and exposing them.
   - **Reload Telegraph Window:** Pass `active = !store.isReloading && store.freezeTimer <= 0` to `store.setSniperLaser(..., active)`. When the sniper reloads (`1.6s`), the red laser vanishes — giving alert runners a readable, exhilarating green light to sprint across the open lane!
3. **Shockwave Shot Collision Safety (`lines 272-288`):**
   - Currently teleports runners up to `3.15m` via direct `position` mutation, risking clipping into cover or out of canyon bounds. Convert to a clamped knockback impulse (or step-raycast/clamp push to max `2.2m` inside `mapBounds` and outside cover AABBs).

---

## 2. Mode 2: Giant Table Sumo (`SumoScene.tsx`)

### 2.1 The Math Problem: 11.3m One-Punch Ring-Outs

Current normal punch parameters (`SumoScene.tsx:336-344, 653-676`):
- `horizForce = 22.5 m/s`, `upForce = 6.2 m/s`, `gravity = 26.0 m/s²`, `airDrag = 0.75 /s`, `kbDrag = 2.6 /s`, `walkDrag = 9.5 /s`.
- Airborne duration: $t_{\text{air}} = \frac{2 \cdot 6.2}{26.0} = 0.477\text{ s}$.
- Airborne travel alone: $d_{\text{air}} = \frac{22.5}{0.75}(1 - e^{-0.75 \cdot 0.477}) = \mathbf{9.02\text{ m}}$.
- Landing velocity: $v_{\text{land}} = 22.5 \cdot e^{-0.358} = 15.73\text{ m/s}$, skidding another **~2.3m** on ground.
- **Total displacement from ONE normal punch = `~11.3 meters`** on an arena whose radius is ~9–10m (`distCenter > 8.6`)! Giant Glove (`37.1 m/s`, `upForce = 9.8`) launches **>21m**!

**Result:** A single unbuffed punch from dead center is an instant ring-out — eliminating footsies, neutral scraps, and edge-recovery drama.

### 2.2 Core Upgrade: Escalating Sumo Stagger Curve ("Sumo Balance %")

Add a per-fighter `stagger` value (`0` to `150`, starts `0` each round; decays slowly at `6/s` only after `3.5s` without being hit):
$$\text{kbMult}(s) = \min\!\left(2.05,\; 1.0 + 0.0075 \cdot s\right)$$

| Attack | Base `horizForce` | Base `upForce` | Stagger Added | Travel @ `0%` | Travel @ `50%` (`1.38x`) | Travel @ `100%` (`1.75x`) |
|---|---:|---:|---:|---:|---:|---:|
| **Light Punch (Sweet)** | `13.5` | `4.6` | `+22` | `~4.4 m` (mid-push) | `~7.2 m` (rim danger) | `~10.6 m` (center KO) |
| **Light Punch (Grazing)** | `10.2` | `3.8` | `+14` | `~3.0 m` | `~4.9 m` | `~7.1 m` |
| **Jump-Punch (Meteor)** | `15.5` | `3.0` (`-5.5` vs airborne) | `+26` | `~4.7 m` / dunk | `~7.4 m` / dunk | `~10.8 m` / dunk |
| **Shoulder-Tackle Dash** | `17.5` | `5.6` | `+28` | `~6.4 m` | `~10.1 m` | `~14.4 m` |
| **Giant Glove Punch** | `24.5` (`1.81x` base) | `7.2` | `+36` | `~10.4 m` | `~16.2 m` | `~22.0 m` |
| **Sumo Shockwave (Center -> Rim)** | `21.0 -> 9.5` | `6.8 -> 3.6` | `+30 -> +14` | `~8.8m -> 2.7m` | `~13.8m -> 4.3m` | `~19m -> 6.3m` |

**Why this fixes Flow & Competence:** Early hits feel chunky and push rivals onto cracking outer tiles without instant coin-flip KOs; 2–3 exchanges build visible tension until the 3rd/4th hit rockets them off the Dohyo.

---

### 2.3 Melee Hitboxes, Hitstun vs. Edge Recovery & Jump-Punch

1. **Tighten Punch Range & True Front Cone (`SumoScene.tsx:344, 357-358`):**
   - **Bug:** `dot > -0.25` is a **`209°` cone** (not 160°!), and `dist < 1.7` hits `360°` behind the attacker at nearly 2 body-widths; `maxRange = 2.95m` causes phantom air punches.
   - **Upgrade:**
     - `maxRange`: `2.95m -> 2.35m` (Giant Glove `3.55m -> 3.00m`), `dy < 1.9m`.
     - Front cone: `dot > 0.25` (true `151°` front arc) OR point-blank `dist < 1.15m`.
     - **Sweet-Spot / Grazing Split:** Sweet-spot (`dist < 2.05m && dot > 0.60`) deals `1.0x` force + `42ms` hitstop; outer/side graze deals `0.75x` force + `26ms` hitstop.
     - **Micro-Lunge (`line 330`):** `4.8 -> 3.8`, capped so horizontal speed during air-punch cannot exceed `maxWalkSpd + 3.0` (fixes the uncapped Jump+Punch flying boost exploit!).
2. **Separate Hitstun from Knockback DI (`SumoScene.tsx:307, 465-488`):**
   - **Current Dual Bug:** (a) Fighters in `knockbackUntil` (`540ms`) can immediately Dash on frame 1, which **hard-overwrites `vx/vz = dashDir * 21`** and completely erases knockback! (b) Simultaneously, `stunMs (540ms) > punchCooldown (480ms)` would cause stunlock if actions were locked for the whole duration.
   - **Upgrade:** Add `hitStunUntil` (`now + 220` light / `now + 320` heavy) distinct from `knockbackUntil` (`now + 460` light / `now + 660` heavy):
     - While `hitStunUntil > now`: cannot Punch, Dash, or Jump (guarantees visible impact and prevents frame-1 dash canceling).
     - After `hitStunUntil` expires (while `knockbackUntil > now`): player **can** trigger an **Edge-Recovery Dash**, which **blends** velocity (`vx = vx * 0.35 + dashDirX * 19.5`) rather than hard-overwriting! High-stagger launches still kill, while mid-stagger launches allow hype clutch saves back onto intact stone slabs!
     - Add **`110ms` input buffers** for both Punch and Dash (`punchBufferUntil`, `dashBufferUntil`) matching the existing `120ms` Jump Buffer.
3. **True Jump-Punch ("Meteor Haymaker") (`SumoScene.tsx:321-380`):**
   - When `!attacker.grounded && attacker.y > 0.45`:
     - Applies `1.15x` horizontal force (`15.5` base), lower pop (`3.0`) on grounded targets, and a **downward spike (`target.vy = Math.min(target.vy, -5.5)`)** if the target is airborne (`!target.grounded`) — enabling hype aerial dunks straight into freshly crumbled holes!
     - Gives the attacker a tiny upward hang-pop (`attacker.vy = Math.max(attacker.vy, 2.6)`) on hit + deeper punch pitch (`0.82`) + extra shockwave burst.
4. **Dash Shoulder-Tackle Polish & Head-On Sumo Clash (`SumoScene.tsx:475-488, 611-632`):**
   - **Fix `grounded` Bug (`line 485, 689`):** Setting `local.vy = 2.2` during dash lifts `y > 0` without setting `local.grounded = false`, leaving `grounded = true` in midair. Either set `local.vy = 0` (grounded bull-rush with skid dust trail!) or explicitly set `local.grounded = false` on launch. Recommendation: **keep dash grounded (`vy = 0`) when starting on ground** so shoulder-tackles visually bulldoze across tiles with continuous dust sparks, while air-dashes stay horizontal with `vy = Math.max(local.vy, 2.5)` for edge recovery!
   - **Prevent Dash+Punch Instant Stacking:** Disallow `doPunch` while `dashUntil > now` (allow dash-cancel punch only in final `50ms` at `0.7x` force).
   - **Symmetric Head-On Clash:** Before applying normal dash hits, check pairs where **both** `a.dashUntil > now && b.dashUntil > now && dist < 1.65`: cancel both dashes, bounce both symmetrically apart at `13.5 m/s` (`upForce = 4.5`), trigger `75ms` hit-stop + `'shockwave'` burst + `'slam'` SFX! Eliminates array-order bias (`nextFighters[0]` always winning) and creates electric highlight moments.
   - **AI Bot Dash/Recovery (`lines 539-609`):** Give bots a `4.5s` dash cooldown to perform telegraphed shoulder-tackles (when `3.2–5.0m` from a rival near the rim) and panic recovery dashes when knocked over void tiles.

---

### 2.4 Sumo Ability Balance Audit (`SumoScene.tsx:491-531`)

| Ability | Current Issues | Recommended Surgical Rebalance |
|---|---|---|
| **`sumo_shockwave`** | **S+ Broken:** `6.4m` radius (`12.8m` diameter = ~65% of arena), `29.0` flat force with **zero falloff** and **zero telegraph**. Instant multi-KO button. | Reduce radius **`6.4m -> 4.8m`**. Add **`0.28s` anticipation hop + expanding orange ground ring telegraph** before slam fires. Apply linear distance falloff: `force = 21.0 * (1 - 0.55 * (d / 4.8))` (`21.0` center -> `9.5` rim). |
| **`iron_body`** | **S Dominant:** `0.22x` KB taken + `1.45x` punch + `1.40x` dash + nearly full speed (`6.6` vs `8.8`) + full `21 m/s` dash for `4s`. No meaningful weakness. | Clarify as **defensive anchor**: KB taken `0.22x -> 0.32x`, punch boost `1.45x -> 1.15x`, dash boost `1.40x -> 1.15x`, dash speed `-25%` (`15.5 m/s`) while active. Walk speed `6.2`. |
| **`gold_belt`** | **A+ Snowball:** `8s` duration gives both `2x` KO score AND `+30%` punch / `+25%` dash power. | Duration `8s -> 6.5s`, combat power `1.30x -> 1.12x` (punch & dash), keep `2x` KO score. **Add Bounty Counterplay:** knocking out an active Gold Belt holder awards `+50` bonus points! |
| **`giant_glove`** | **B- Frustrating:** Banner claims `2X` while code is `1.65x`; **whiffing consumes the buff** (`line 326`), wasting the entire cooldown. | Align damage to **`1.85x` base** (`25.0` horiz / `7.2` up — guaranteed heavy KO on any staggered rival; update banner to match!). Arm for up to `7s` and **only consume on hit** (or refund `50%` cooldown if whiffed). |
| **`ice_trap`** | **C Underwhelming:** Small `2.6m` puddle dropped at own feet; easily jumped; zero knockback synergy. | Expand radius **`2.6m -> 3.4m`**, spawn `1.8m` *behind* or *ahead* (throw `2.4m` forward along yaw so you can cut off rivals!), duration `6s -> 7.5s`, and add **`1.28x` knockback amplification** to any fighter struck while standing on ice! |

---

## 3. Mode 3: Color & Symbol Drop (`ColorDropScene.tsx`)

### 3.1 The Math Problem: Why Shove & Hop Dash Barely Move Anyone

In `ColorDropScene.tsx`:
- Grid tiles span `~17.0m / 6 = 2.83m` (`TILE_SPACING`).
- Comment on line 393 targets **"~1.2 tiles controlled nudge"** (`~3.4m` for Power Shove, `~2.2m` for normal shove).
- **Actual math in current code:**
  1. Line 531 applies `damp = Math.pow(0.84, dt * 60)` = exponential drag rate **`10.46 /s`** EVERY frame (even when shoved or airborne!).
  2. Line 445 clamps local player speed back toward `7.8 m/s`, and **line 516 hard-clamps AI bot speed to `6.4 m/s` on the very first frame!**
  3. Resulting actual shove distance:
     - Normal shove (`8.2`) on local: `8.2 / 10.46 = 0.78m` (`0.27 tiles`).
     - Normal OR Power Shove (`14.5`) on an AI bot: hard-clamped to `6.4` on frame 1 -> **`0.61m` (`0.21 tiles`)**!
     - `hop_dash` (`18.5` burst) suffers the exact same clamp + `10.46/s` ground drag in midair!

### 3.2 Surgical Shove, Body-Jostle & Hop-Dash Fixes (`ColorDropScene.tsx`)

1. **Add `shovedUntil` & `hopUntil` Physics States on `DropPlayer`:**
   - Exempt `shovedUntil > now` and `hopUntil > now` from the walk-speed clamp (for **both** local player `line 445` and AI bots `line 515`!).
   - Replace uniform `Math.pow(0.84, dt * 60)` (`10.46/s`) with state-aware exponential damping (`Math.exp(-drag * dt)`):
     - Normal grounded walk: `drag = 10.2 /s` (snappy stop on tiny safe tiles!).
     - Shoved (`shovedUntil > now`): `drag = 4.2 /s` (normal) or `3.2 /s` (Power Shove) — lets the victim slide cleanly across tile boundaries!
     - Hop-Dash / Airborne (`hopUntil > now || y > 0.1`): `drag = 2.2 /s`.
2. **Calibrated Shove Forces, Range, Cone & Cooldown (`lines 389-414, 451-455`):**
   - **Normal Shove:** `shoveForce = 10.5`, `shovedUntil = now + 260`. Theoretical slide: $\frac{10.5}{4.2}(1 - e^{-1.09}) + \frac{3.52}{10.2} \approx \mathbf{2.00\text{ m}}$ (**`~0.72 tiles`** — knocks an off-center rival off a safe tile, while a dead-center defender barely clings to the edge!).
   - **Power Shove:** `shoveForce = 15.5`, `shovedUntil = now + 380`. Theoretical slide: $\frac{15.5}{3.2}(1 - e^{-1.22}) + \frac{4.59}{10.2} \approx \mathbf{3.85\text{ m}}$ (**`~1.36 tiles`** — guaranteed knock-off from center of a tile!).
   - **Directional Cone (`line 400`):** Replace `360°` circle with a forgiving **`165°` front cone** (`dot > 0.13`) + point-blank grace (`d < 1.05m`). Range: `2.10m` normal, **`2.45m`** Power Shove.
   - **Cooldown:** Increase `0.65s -> 0.85s` + **`100ms` shove input buffer**. Prevents spam-chaining two shoves in 1.3s with no counterplay while making each late-wave shove a deliberate tactical read.
   - **Tactile Feedback:** Set `targetP.hitFlashUntil = now + 180`, trigger `haptics.sniperShot()` when **either** `attacker.isLocal || targetP.isLocal`, and add a subtle `0.25` camera nudge when local player is shoved.
3. **Soft Crowd Jostling (Missing Body Collision):**
   - Add a lightweight elastic body separation loop (`minSep = 0.76m`, soft push factor `0.45`, velocity bump `0.65`) so players can't ghost-stack on the exact same center pixel of a tile. Two or three players can share a `2.83m` tile comfortably, while 5–6 players physically bump and jostle for center footing!
4. **Hop Dash Calibration (`lines 472-477`):**
   - Set `local.hopUntil = now + 380`, burst speed `13.5 m/s` (unclamped during `hopUntil` with `2.2/s` air drag -> travels **`~3.9m` / `1.4 tiles`** cleanly!), `vy = 6.4` (airtime `0.71s` at `g = 18` -> vaults right over a missing/falling tile gap!).

### 3.3 Anti-Push Counterplay & Tile-Drop Tension (`ColorDropScene.tsx`)

1. **Active Anti-Push Deflection Counterplay (`line 401`):**
   - Currently `if (targetP.antiPushUntil > now) continue;` silently whiffs with zero feedback.
   - **Upgrade:** When a shove strikes an `antiPushUntil > now` player:
     - Play metallic/shield clang SFX (`audioManager.playSfx('slam', 0.65, 1.5)`), emit blue spark burst at midpoint, trigger haptics for both, AND **recoil-bounce the attacker backward** (`attacker.vx -= (dx / d) * 7.2`, `attacker.vz -= (dz / d) * 7.2`, `attacker.shovedUntil = now + 220`)!
     - Turns `anti_push` from passive armor into a clutch **counter-shove bait** that punishes greedy aggressors!
2. **Tile-Drop Telegraph & Fair Edge Grace (`lines 331-352, 537-546`):**
   - **Extend `shaking` window `0.35s -> 0.55s`:** Gives mobile players a fair reaction window for last-split-second lunges/hops. Ramp shake amplitude from `0.03 -> 0.14` and emissive red from `0.15 -> 0.70`, and play a warning rumble/tick SFX right when `shaking` starts (plus countdown beeps at `2s`, `1s`).
   - **Foot-Radius Floor Support (`line 537`):** Replace single-point `findTileUnder(p.x, p.z, nextTiles)` with a **5-point foot check** (center + 4 cardinal offsets at `r = 0.22m`). If ANY point touches a non-falling tile, `hasFloor = true`! Eliminates unfair "my shoe was on the safe square!" drops.
   - **Smarter Bot Shove Timing (`line 520`):** Only call `doShove(bot)` if an alive rival is actually within `2.05m` (stops bots punching empty air!) and allow bots to shove during both `nextWaveTime < 2.0` AND `nextWavePhase === 'shaking'` for authentic last-second panic.
   - **Minor Performance Hygiene (`line 300`):** Hoist `const _broadcastCamPos = new THREE.Vector3(0, 18.0, 16.0);` outside `useFrame` to eliminate 60/sec GC allocations on mobile.

---

## 4. Consolidated Tuning Knobs Reference

All values below should live in data/config tables (`assets/data/` or mode config modules) rather than hardcoded inline literals:

| Mode | Knob | Category | Current | Recommended | Range | Rationale |
|---|---|---|---:|---:|---|---|
| **Sniper** | `headHitboxRadius` | Feel | `0.17m` | `0.20m` (`0.22m` prone) | `0.17–0.23m` | Mobile touch readability at 50–80m |
| **Sniper** | `swayBase` / `swayPerZoom` | Feel | `0.004` / `0` | `0.0020` / `0.00055` | `0.001–0.007` | High-zoom tension + rewards Breath Hold |
| **Sniper** | `recoilPitchScopedBase` | Feel | `0.085` | `0.042 / sqrt(0.5*zoom)` | `0.020–0.055` | Keeps tracer & hit-spark inside 6x viewport |
| **Sniper** | `boltCycleSec` / `rapidBoltSec` | Gate | `0.95s` / `0.12s` | `0.95s` / `0.36s` | `0.30–1.20s` | Rapid Bolt stays controllable & readable |
| **Sniper** | `fireBufferMs` | Feel | `0ms` | `150ms` | `100–180ms` | Prevents dropped taps on bolt-action rhythm |
| **Sumo** | `punchRange` / `punchConeDot` | Feel | `2.95m` / `-0.25` | `2.35m` / `0.25` | `2.1–2.6m` / `0.1–0.4` | Eliminates phantom hits & behind-back punches |
| **Sumo** | `punchBaseHoriz` / `upForce` | Curve | `22.5` / `6.2` | `13.5` / `4.6` | `12–16` / `4.0–5.5` | Fixes 11.3m 1-tap KO; enables stagger escalation |
| **Sumo** | `staggerKbSlope` / `maxMult` | Curve | `0` / `1.0` | `0.0075` / `2.05x` | `0.005–0.010` | 3–4 hits escalate from center push to explosive KO |
| **Sumo** | `hitStunMs` / `kbDiMs` | Feel | `540ms` (merged) | `220ms` / `460ms` | `180–280ms` / `400–550ms` | No frame-1 dash cancel; no stunlock; clutch recovery |
| **Sumo** | `shockwaveRadius` / `telegraphSec` | Gate | `6.4m` / `0s` | `4.8m` / `0.28s` | `4.2–5.2m` / `0.2–0.35s` | Counterable AoE with `1.0 -> 0.45` distance falloff |
| **Color Drop** | `shoveForce` / `powerShoveForce` | Curve | `8.2` / `14.5` (clamped) | `10.5` / `15.5` (unclamped) | `9–12` / `14–17` | Achieves true `0.72` / `1.36` tile shove displacement |
| **Color Drop** | `shovedDrag` / `powerShovedDrag` | Feel | `10.46/s` | `4.2/s` / `3.2/s` | `3.0–5.0/s` | Crisp slide off tile edges during `260/380ms` window |
| **Color Drop** | `shoveCooldownSec` | Gate | `0.65s` | `0.85s` | `0.75–1.0s` | Tactical late-wave shoves instead of spam |
| **Color Drop** | `antiPushRecoilForce` | Feel | `0` (silent ignore) | `7.2` | `6.0–8.5` | Rewards timing Anti-Push with aggressor bounce-off |
| **Color Drop** | `tileShakeTelegraphSec` | Gate | `0.35s` | `0.55s` | `0.45–0.65s` | Fair mobile reaction + escalating panic audio |

---

## 5. Acceptance Criteria (Functional & Experiential Validation)

### Sniper vs. Runners
- **Functional:** Rotating a prone/crouching runner through `0°`, `90°`, `180°`, `270°` yaw keeps `headHitboxRef` centered on `mixamorigHead` within `< 0.03m`; shooting through a dead corpse hits a live runner behind them; laser terminates on decoy clones and disappears during reload; non-lethal body hits (`hp: 2 -> 1`) never trigger `'kill'` VO.
- **Experiential:** At `6x` zoom, firing keeps the tracer impact point visible within the scope viewport; pressing Fire `100ms` before bolt completion fires cleanly on frame 0 of readiness; Breath Hold settles sway smoothly without snapping.

### Giant Table Sumo
- **Functional:** A `0%` stagger punch from `(0, 0)` pushes a target `4.0–4.8m` (remains on intact Dohyo); a `100%` stagger punch from `(0, 0)` achieves ring-out (`>10m`); head-on simultaneous dashes produce symmetric Clash recoil regardless of array index; airborne Jump-Punch on an airborne target drives `vy <= -5.5`.
- **Experiential:** Players cannot cancel knockback within the first `220ms`, yet CAN execute dramatic recovery dashes after `220ms` on mid-stagger hits; Shockwave's `0.28s` ring telegraph gives observant players a fair jump/dash escape window; Giant Glove never wastes cooldown on an empty whiff.

### Color & Symbol Drop
- **Functional:** Normal shove displaces both local players and AI bots `1.8–2.2m` (`~0.7 tiles`); Power Shove displaces `3.4–4.0m` (`~1.3 tiles`); `hop_dash` clears a `1.4`-tile gap (`~3.9m`); shoving an `anti_push` player bounces the attacker back `~1.4m` with clang SFX/VFX; standing with a foot (`0.22m` radius) on a safe tile prevents falling through seams.
- **Experiential:** Last-second tile scrambles during the `0.55s` shaking telegraph feel tense and fair on mobile touch controls; crowded safe tiles visibly jostle fighters toward the rim without ghost-stacking.

---

## 6. Open Concerns / Out-of-Scope Store Dependencies

The following items live in store/shared files outside the 4 audited files and should be verified by `gameplay-programmer` during implementation:
- **CONCERN (`colorDropStore.ts`):** Verify whether `tile.locked` (from `tile_lock` / Altın Kilit) resets at `beginNextWave()` — if it persists across waves, a single cast creates a permanent camp exploit for the rest of the round.
- **CONCERN (`gameStore.ts`):** Verify `RunnerState` supports velocity-based knockback (for converting Sniper's `sniperShockwaveArmed` from raw position teleportation to safe impulse) and verify `useGameStore` reset clears any bolt/reload flags cleanly between rounds.
- **CONCERN (`sumoStore.ts` / `colorDropStore.ts`):** Adding `stagger`, `hitStunUntil`, `punchBufferUntil`, `dashBufferUntil` (Sumo) and `shovedUntil`, `hopUntil`, `hitFlashUntil` (Color Drop) requires extending `SumoFighter` and `DropPlayer` interfaces + resetting them in `startNextRound()`.
