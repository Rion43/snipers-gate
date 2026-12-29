# QA Test Plan & Acceptance Criteria — Sniper's Gate (`team-level` Map Upgrades)

**Target Project:** Sniper's Gate (`snipers-gate`)  
**Scope:** `mapData.ts`, `SniperAI.tsx`, `TacticalItems.tsx`, `RunnerController.tsx`, `PoolPartyMap.tsx`, `CandyLandMap.tsx`, `KitchenMap.tsx`, `ToyRoomMap.tsx`  
**Owner:** QA Tester (`qa-tester`) — Reports to `qa-lead`

---

## Test Evidence Routing

| Story Type | Covered Test Cases | Required Evidence | Output Location | Gate Level |
|---|---|---|---|---|
| **Logic** (AABBs, formulas, timers, caps) | TC-MAP-01, TC-MAP-05, TC-MAP-06, TC-MAP-07 | Automated unit test (or verified deterministic run until Vitest is added) | `tests/unit/maps/` | **BLOCKING** |
| **Integration** (collision, AI, hazards, perf) | TC-MAP-02, TC-MAP-03, TC-MAP-04, TC-MAP-08, TC-MAP-10 | Documented playtest + `npm run build` pass | `tests/integration/maps/` | **BLOCKING** |
| **Visual/Feel** (readability, cues, lighting) | TC-MAP-09 | Retained browser screenshots per map + lead sign-off | `production/qa/evidence/` | **BLOCKING** |

### Pre-Flight Build Gate (Mandatory Before Manual QA)
- Run `npm run build` (`tsc -b && vite build`).
- **Pass Criteria:** Exit code `0`, zero TypeScript errors, zero Vite bundle errors.

---

## Test Cases

### TC-MAP-01 — `getObstacleAABBs()` Map Geometry Alignment
**Type:** Logic | **Output:** `tests/unit/maps/` | **Gate:** BLOCKING  
**Precondition:** `mapData.ts` loaded; `crates = []`, `extraBoxes = []`.  
**Steps:**
  1. Call `getObstacleAABBs([], 'pool')` and `getObstacleAABBs([], 'candy')`.
  2. Call `getObstacleAABBs([], 'kitchen')`, `getObstacleAABBs([], 'toyroom')`, and `getObstacleAABBs([], 'classic')`.
  3. Inspect returned AABB IDs and `minX`/`maxX` bounds for each map.
**Expected Result:**
  - `pool` and `candy` return exact `KITCHEN_COVERS` AABBs (identical count and IDs to `kitchen`, all `minX >= -12.8` and `maxX <= 12.8`, zero `sandbag-*` entries, zero `MAP_COVERS` 52m entries).
  - `classic` includes `MAP_COVERS` (excluding elevated tower parts with `bottomY >= 1.8`) plus 6 `sandbag-*` footprints.
  - Passing a `crate` with `broken: true` omits it from returned AABBs; `broken: false` includes it.
**Pass Criteria:** 100% ID and coordinate parity between `pool`, `candy`, and `kitchen` AABB arrays; zero out-of-bounds (`|x| > 14`) AABBs on 28m maps; broken crates excluded.

---

### TC-MAP-02 — Spawn Flank Sealing, Mid-Lane Staging Covers & Zone 4 Final Forts
**Type:** Integration | **Output:** `tests/integration/maps/` | **Gate:** BLOCKING  
**Precondition:** Launch Runner Solo and Sniper modes on `toyroom`, `kitchen`, `pool`, and `candy`.  
**Steps:**
  1. Spawn as Runner; stand behind `*-spawn-flank-l` (`x = -9.6`) and `*-spawn-flank-r` (`x = +9.6`) at spawn (`z = 41.5` ToyRoom / `z = 43.0` Kitchen/Pool/Candy). Verify Sniper laser/LOS from tower is blocked.
  2. Traverse mid-lane through Zone 2–3 on `toyroom` (`toy-mid-1/2/3`) and `kitchen`/`pool`/`candy` (`kit-mid-1` at `z = -11.5`, `kit-mid-2` at `z = -31.5`). Verify physical Rapier collision and LOS blocking on each cover.
  3. Advance to Zone 4 staging forts (`toy-ball-l/r` at `z = -36.5/-37.5`; `kit-sugar-l/r` at `z = -38.5/-39.5`), crouch behind each fort, and verify cover blocks Sniper LOS before final 9–10m sprint to Safe Gate.
**Expected Result:**
  - Spawn flank bunkers (`height >= 2.9m`) block direct elevated sniper sightlines at spawn flanks.
  - No mid-lane uncovered gap exceeds ~20m on `kitchen`/`pool`/`candy` or `toyroom`.
  - Zone 4 forts (`size: [2.4, 2.0, 2.0]`) physically block movement and sniper raycasts (`userData.isCover === true`).
**Pass Criteria:** Sniper AI laser terminates on every new flank, mid-lane, and Zone 4 cover mesh without acquiring lock on a crouched runner behind it; runner cannot walk through any new cover collider.

---

### TC-MAP-03 — Sniper Tower Front-Lip Alignment & Unobstructed Downrange LOS
**Type:** Integration | **Output:** `tests/integration/maps/` | **Gate:** BLOCKING  
**Precondition:** Enter Sniper role and Runner Solo role on all 5 maps (`classic`, `toyroom`, `kitchen`, `pool`, `candy`).  
**Steps:**
  1. As Sniper, aim downward at steep pitch toward Zone 4 (`z = -36..-44`) and mid-corridor on each map.
  2. Verify `sniperTowerPos` matches front lip (`classic: [0, 15.8, -45.65]`, `toyroom: [0, 14.8, -45.25]`, `kitchen/pool/candy: [0, 15.0, -47.25]`).
  3. As Runner, inspect `SniperTowerAvatar` position on each map's tower deck (`z = -45.25` ToyRoom; `z = -47.25` Kitchen/Pool/Candy).
**Expected Result:**
  - Sniper camera/muzzle does not clip into parapet/deck floor when aiming at Zone 4.
  - `SniperTowerAvatar` stands cleanly on the front lip without floating or clipping into the north wall.
**Pass Criteria:** Zero self-occluded shots against Zone 4 targets on all 5 maps; sniper laser originates from front lip rather than inside tower geometry.

---

### TC-MAP-04 — ToyRoom Loop Train Clearance (Track 1 & Track 2)
**Type:** Integration | **Output:** `tests/integration/maps/` | **Gate:** BLOCKING  
**Precondition:** Load `toyroom` map; observe `LoopTunnelTrain` for at least 2 full 14.0s cycles (`0–7s` Track 1 @ `z = -12.0`, `7–14s` Track 2 @ `z = -24.0`).  
**Steps:**
  1. Watch the 3-car train pass along Track 1 (`z = -12.0`, collider `z ∈ [-12.95, -11.05]`) and Track 2 (`z = -24.0`, collider `z ∈ [-24.95, -23.05]`).
  2. Inspect clearance against `toy-lego-bar-l/r` (`z = -9.5`), `toy-mid-3` (`z = -18.0`), and shifted `toy-lego-bar2-l/r` (`z = -20.2 / -20.5`).
  3. Jump onto the moving train roof (`height = 1.75m`) and ride across the lane.
**Expected Result:**
  - Train passes cleanly between both Mouse-Hole Tunnels on Track 1 and Track 2 with zero geometric intersection against any static cover.
  - Runner can jump onto and ride the kinematic train roof without falling through or snagging on barricades.
**Pass Criteria:** Minimum ≥ 1.8m Z-gap between Track 2 train hull and `toy-lego-bar2-l/r` (`-23.05` vs `-21.15`); zero visual clipping across 2 complete cycles.

---

### TC-MAP-05 — Medkit Placement & Frame-Rate-Independent Channeling
**Type:** Logic | **Output:** `tests/unit/maps/` | **Gate:** BLOCKING  
**Precondition:** Runner Solo mode; runner takes 1 body hit (`hp === 1`); `medkitAvailable === true`. Test at 30 FPS (throttled) and 60+ FPS.  
**Steps:**
  1. Locate medkit on `classic` (`[0, 0.5, 1.4]`), `toyroom` (`[-1.2, 0.5, 14.0]`), and `kitchen`/`pool`/`candy` (`[-0.8, 0.5, 13.3]`). Verify it sits in cover shadow, not embedded in a collider.
  2. Enter radius `< 2.6m` and remain stationary (`instSpeed < 0.45 m/s`) for `2.4s`. Measure time to heal (`hp: 1 -> 2`).
  3. Repeat on a fresh wounded state: channel to ~50%, then move at `>= 0.5 m/s` (walk/strafe). Verify progress resets immediately to `0`.
  4. Approach medkit at full HP (`hp === 2`). Verify medkit is NOT consumed and progress remains `0`.
**Expected Result:**
  - Channel completes in `2.4s ± 0.15s` identically at 30 FPS and 60+ FPS.
  - Moving `>= 0.45 m/s` or leaving `2.6m` radius resets `medkitProgress` to `0`.
  - Full-HP runner cannot consume medkit.
**Pass Criteria:** Heal duration within `[2.25s, 2.55s]` across framerates; movement interrupt resets progress to `0` on next frame; medkit unreachable/unusable at `hp === 2`.

---

### TC-MAP-06 — Sniper AI Patrol Width & Decoy 2.6s Distraction Cap
**Type:** Logic | **Output:** `tests/unit/maps/` | **Gate:** BLOCKING  
**Precondition:** Runner Solo mode on `classic` (`maxX = 23.6`) and `kitchen`/`toyroom` (`maxX = 12.8`).  
**Steps:**
  1. Stay behind cover so Sniper AI enters patrol sweep. Observe laser endpoint X-range on `classic` vs. 28m maps.
  2. Collect and throw a Decoy (`E`). Start timer when Sniper laser snaps to decoy; step out of cover while decoy is active.
  3. Keep observing past `2.6s` after decoy deployment while exposed.
**Expected Result:**
  - Patrol X-amplitude scales with map width (`bounds.maxX * 0.78`: `~18.4m` on Classic, `~10.0m` on 28m maps) — laser stays inside playable lanes rather than sweeping off-map walls.
  - Sniper AI stays distracted by a single decoy for at most `2.6s` (`2600ms`), then immediately re-acquires visible runners (zero infinite stunlock).
**Pass Criteria:** Patrol laser never exceeds `±(bounds.maxX * 0.85)` during idle sweep; Sniper re-targets exposed runner within `2.6s + 0.5s` of decoy throw.

---

### TC-MAP-07 — Runner Movement Speeds: Wounded (`0.72x`) & Sugar Rush Cap (`11.0 m/s`)
**Type:** Logic | **Output:** `tests/unit/maps/` | **Gate:** BLOCKING  
**Precondition:** Runner Solo mode; inspect `RunnerController` speed calculation (`base = (prone: 2.2 | crouch: 4.1 | stand: 6.2) * 0.82`).  
**Steps:**
  1. Measure standing base speed (`5.084 m/s`) vs. wounded standing speed (`hp === 1`). Verify sprint is disabled while wounded (`sprintMult === 1.0`).
  2. Activate Sugar Rush while healthy and standing (`5.084 * 1.4 = 7.118 m/s`, capped at `<= 11.0 m/s`), and while wounded (`5.084 * 0.72 * 1.4 = 5.125 m/s`).
  3. Verify prone (`1.804 m/s` base / `1.299 m/s` wounded) and crouch (`3.362 m/s` base / `2.421 m/s` wounded) speeds remain proportional and non-zero.
**Expected Result:**
  - Wounded multiplier is exactly `0.72x` (recoverable mobility, not immobilized).
  - Sugar Rush multiplier is `1.40x` and hard-clamped by `Math.min(11.0, ...)`.
**Pass Criteria:** `maxVelLimit` equals formula outputs within `±0.01 m/s`; `maxVelLimit <= 11.0` in all stance/buff combinations; `sprintMult === 1.0` when `isWounded || stance !== 'stand'`.

---

### TC-MAP-08 — Interactive Hazards: CandyLand Trampolines & PoolParty 5.5s Radial Fountains
**Type:** Integration | **Output:** `tests/integration/maps/` | **Gate:** BLOCKING  
**Precondition:** Runner Solo mode on `candy` and `pool`.  
**Steps:**
  1. **CandyLand:** Run onto Trampoline 1 (`[-3.5, 0, 12]`) and Trampoline 2 (`[4.0, 0, -14]`) within `r < 1.85m, y < 1.8m`. Verify upward launch (`vy = 8.2`), forward Z-clamp (`vz ∈ [-11.5, -7.5]`), spring SFX, and confetti burst. Verify no double-trigger while ascending (`lv.y >= 4.5`).
  2. **PoolParty:** Approach Fountain 1 (`[-5.5, 0, -20]`) and Fountain 2 (`[5.5, 0, -24]`). Time the 5.5s cycle:
     - `0.0s–3.0s`: Active jet + splash particles + outward radial push within `r < 3.0m` (stronger near center via `1 - r / 3.0`).
     - `3.0s–4.9s`: Calm window (`scale.y -> 0.14`), zero push force.
     - `4.9s–5.5s`: Pre-eruption warning telegraph (`scale.y -> 0.45 ± 0.1` rapid pulse), zero push force until cycle wraps to `0.0s`.
**Expected Result:**
  - Candy trampoline launches runner smoothly forward over mid obstacles without launching out of bounds (`|x| > 14` or `y < -3`).
  - Pool fountain push is strictly synchronized with the 3.0s active visual jet and telegraphed 0.6s before activation.
**Pass Criteria:** Trampoline launch sets `vy = 8.2` and `vz ∈ [-11.5, -7.5]` with zero OOB clipping; Pool fountain applies zero push during `3.0s <= cycleT < 5.5s` and measurable radial push during `cycleT < 3.0s` at `r < 3.0m`.

---

### TC-MAP-09 — Visual Readability, Breakable Sandcastle Identity & Emissive Safe Zone Pads
**Type:** Visual/Feel | **Output:** `production/qa/evidence/` | **Gate:** BLOCKING  
**Precondition:** Launch live browser preview; capture screenshots on `candy` and `pool` from both Sniper Tower and Runner POV.  
**Steps:**
  1. **CandyLand Boardwalk:** Inspect floor from Sniper Tower POV. Verify warm-cream plank texture (`#fdf2e2` / `#f7e6cf`) provides clear dark-silhouette figure-ground contrast against running players (no neon/high-frequency checkerboard clutter).
  2. **PoolParty Breakable Sandcastles:** Verify `kit-mug-m` uses a solid `poolCabanaCanopy` (NOT a sandcastle) so Sandcastle models are 100% exclusive to breakable crates. Shoot a Sandcastle once (`hp === 1`) and verify visible tilt (`[0.08, 0.06, -0.14]`), drop (`-0.12m`), darker tint (`#c2691e`), and tipped red bucket. Shoot again (`broken === true`) and verify rubble mound + collider removal.
  3. **CandyLand Breakable Waffle Towers:** Shoot once (`hp === 1`) and verify visible stack tilt/offset (`rotation: [0.06, 0, -0.14]`, `x += idx * 0.08`) for colorblind readability.
  4. **Safe Zone Floor Pads (`pool` & `candy`):** Inspect emissive pad at `[0, 0.04, -48.5]` (`9.5 x 4.2m`) while gate is open (`gateOpenRatio > 0.15` → green `#22c55e`) and closing (`<= 0.15` → red `#ef4444`).
**Expected Result:** All visual cues are unmistakable at gameplay distance and retained as screenshots in `production/qa/evidence/`.
**Pass Criteria:** Zero non-breakable sandcastles on `pool`; 1-HP geometric tilt visible without relying on color alone on both `pool` and `candy`; Safe Zone floor pad transitions cleanly between green and red; screenshots archived.

---

### TC-MAP-10 — Dynamic `pointLight` Budget on Kitchen & ToyRoom
**Type:** Integration | **Output:** `tests/integration/maps/` | **Gate:** BLOCKING (Perf)  
**Precondition:** Load `kitchen` and `toyroom` maps; inspect scene light count (via code/scene graph or Three.js stats).  
**Steps:**
  1. Count dynamic `pointLight` instances mounted by `KitchenMap.tsx` (ceiling lamps at `lz ∈ [-30, 0, 30]`).
  2. Count dynamic `pointLight` instances mounted by `ToyRoomMap.tsx` (ceiling lamps at `lz ∈ [-26, 4, 30]`).
  3. Verify GI bounce uses lightweight `directionalLight` instead of multiple `pointLight`s.
**Expected Result:**
  - `KitchenMap` mounts exactly **1** `pointLight` (at `lz === 0`).
  - `ToyRoomMap` mounts exactly **1** `pointLight` (at `lz === 4`).
  - (Note: `TacticalItems.tsx` adds 1 local medkit `pointLight` while uncollected; total scene `pointLight`s `<= 2`.)
**Pass Criteria:** Map-owned dynamic `pointLight` count `=== 1` on both `kitchen` and `toyroom`; no frame-time regressions vs. baseline.

---

## Targeted Regression Checklist

**Regression: `team-level-maps` — `maps / sniper-ai / tactical-items / runner-controller` — 2026-12-28**

- [ ] **AABB Parity (`mapData.ts`):** AI bots on `pool` and `candy` navigate around `KITCHEN_COVERS` without snagging on invisible Classic `MAP_COVERS` walls. *Failure looks like:* bot running in place in open deck space.
- [ ] **Spawn Safety (`mapData.ts` + all 4 new maps):** Runner spawning on left/right flank is not immediately locked by Sniper AI at `t = 0`. *Failure looks like:* red laser piercing spawn flank within 1s of freeze-timer end.
- [ ] **ToyRoom Train Pass-Through (`ToyRoomMap.tsx`):** Train completes both Track 1 & Track 2 loops without clipping `toy-lego-bar2-l/r`. *Failure looks like:* locomotive intersecting colored barricade blocks.
- [ ] **Medkit Channeling (`TacticalItems.tsx`):** Wounded runner heals in `2.4s` stationary and cancels on movement; works identically on `classic`, `toyroom`, `kitchen`, `pool`, `candy`. *Failure looks like:* instant heal, never-completing bar, or unreachable medkit inside a prop.
- [ ] **Decoy Expiry (`SniperAI.tsx`):** Throwing a decoy distracts Sniper AI for `2.6s` then releases lock back to exposed runners. *Failure looks like:* Sniper staring at decoy for entire round.
- [ ] **Hazard Timing (`RunnerController.tsx`, `PoolPartyMap.tsx`, `CandyLandMap.tsx`):** Candy trampolines launch cleanly (`vy = 8.2`); Pool fountains push only during active 3.0s window. *Failure looks like:* invisible push during calm water or double-bounce into ceiling.
- [ ] **Destructible Readability (`PoolPartyMap.tsx`, `CandyLandMap.tsx`):** 1-HP breakables visibly tilt and shatter on 2nd hit with collider removed. *Failure looks like:* intact silhouette at 1 HP or invisible wall after shatter.

---

## QA Concerns & Findings (Found During Code Inspection)

1. **CONCERN [S3-Medium] — ToyRoom Waypoints North of Shifted Barricades (`mapData.ts` L464, L492):**  
   `toy-lego-bar2-l` (`z = -20.2`) and `toy-lego-bar2-r` (`z = -20.5`) were shifted south of Track 2 (`z = -24.0`), but `TOYROOM_WAYPOINTS.left[9]` (`[-7.2, 0, -21.2]`) and `TOYROOM_WAYPOINTS.right[9]` (`[7.4, 0, -22.2]`) still pause **north** of those barricades (sniper-exposed side instead of behind cover at `z ≈ -18.5`). Recommend shifting those two pause waypoints south of `-19.5` and updating the stale Track 1 comment (`z=-15` → `z=-12`) in `mapData.ts` L439.
2. **CONCERN [S4-Low] — Safe Zone Floor Pad Threshold Mismatch (`PoolPartyMap.tsx` L489, `CandyLandMap.tsx` L383 vs. `RunnerController.tsx` L277):**  
   Safe Gate escape triggers while `gateOpenRatio > 0.08`, whereas PoolParty and CandyLand floor pads turn red at `gateOpenRatio <= 0.15` (Kitchen/ToyRoom use `> 0.08`). Between `0.08` and `0.15`, the pad signals "closed" while escape still succeeds. Recommend aligning to `> 0.08`.
3. **CONCERN [Process / Advisory] — No Automated Unit Test Runner Configured (`package.json`):**  
   `package.json` currently has no `test` script (Vitest/Node test runner), so Logic cases (TC-MAP-01, 05, 06, 07) cannot yet run as automated CI gates under `tests/unit/maps/`. Recommend adding Vitest via `/test-setup` so pure functions (`getObstacleAABBs`, `resolveObstacleCollisions`, speed/timer math) run in CI.
