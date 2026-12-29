# Sniper's Gate — Multi-Map Level Design & Spatial Layout Audit

**Project:** Sniper's Gate (3D Web — React Three Fiber + Rapier + Ecctrl)  
**Scope:** Spatial layout, Sniper Tower sightlines, cover spacing/rhythm, 3-lane differentiation, and Final Safe Gate tension across all 5 maps (`classic`, `toyroom`, `kitchen`, `pool`, `candy`).  
**Audited Sources:**
- `src/game/mapData.ts`
- `src/game/ToyRoomMap.tsx`
- `src/game/KitchenMap.tsx`
- `src/game/PoolPartyMap.tsx`
- `src/game/CandyLandMap.tsx`

---

## 1. Critical Cross-Map Findings & Blocking Defects

| Severity | Map(s) | File & Line | Defect | Gameplay Impact |
| :--- | :--- | :--- | :--- | :--- |
| **CRITICAL (BLOCKER)** | `pool`, `candy` | `mapData.ts:190` | `getObstacleAABBs()` only checks `mapId === 'toyroom'` and `mapId === 'kitchen'`, falling back to `MAP_COVERS` (Classic 52m wide) for `pool` and `candy`. | AI Runners collide with **invisible Classic walls/containers** and walk straight through actual Pool/Candy covers. |
| **CRITICAL** | `kitchen`, `pool`, `candy` | `mapData.ts:488-512` | Mid lane has **ZERO static cover** from `kit-choco-m` (`z = -4.3`) to Safe Gate (`z = -49`) — a **44.7m dead zone** (and in `KitchenMap`, `KITCHEN_WAYPOINTS.mid` routes bots straight through `RotatingLazySusan` at `[0, 0, -22]`). | Center lane is unplayable on Pool/Candy after midpoint; bots get wedged on the Lazy Susan in Kitchen. |
| **CRITICAL** | `toyroom` | `ToyRoomMap.tsx:64-67`, `mapData.ts:432-433` | `LoopTunnelTrain` Track 2 runs at `z = -24` (`z: [-24.95, -23.05]`), clipping directly through `toy-lego-bar2-l` (`z: [-24.15, -22.85]`) and `toy-lego-bar2-r` (`z: [-25.15, -23.85]`). | Moving train geometry and kinematic collider pass through static Lego barricades every 14s, crushing/flinging Runners taking cover. |
| **HIGH** | All 5 maps | `mapData.ts:48,61,74` + Map TSX | **Sniper Tower Deck Self-Occlusion:** `sniperTowerPos` is recessed `1.7m` behind the front lip of the sniper shelf on ToyRoom/Kitchen/Pool/Candy (and behind `tower-parapet` on Classic). | Visually blocks the Sniper's downward sightline into the Final Killzone (`z = -15` to `-49` on 28m maps; `z = -35` to `-46` on Classic). |
| **HIGH** | All 5 maps | `mapData.ts:99-101,416,490` | **Spawn Bunkers Leak Sightlines:** Classic has 3.65m–7.35m gaps + `spawn-wall-m` (`h = 2.5m`) exposes standing heads at `z = 45`. ToyRoom/Kitchen/Pool/Candy spawn bunkers are only `9.5–9.6m` wide out of `25.6m` playable width, leaving **8.0m open spawn-kill flanks** on both sides. | Runners can be spawn-sniped immediately on round start. |
| **HIGH** | All 5 maps | `mapData.ts:128-129,437-438,510-511` | **Zone 4 Cover Geometrically Useless:** Final covers at `z = -35` to `-40.5` are only `0.9m–1.1m` tall under a 51°–57° Sniper firing angle (`dy/dz = -1.25` to `-1.55`). | Just `0.5m` behind cover, the Sniper ray drops to `y = 0.26m–0.47m`, hitting even **prone** Runners and turning the final 19–23m into an unfair dead zone. |
| **MEDIUM** | `pool`, `candy`, `kitchen`, `toyroom` | Map TSX files | **Visual-to-Collider & Missing-Collider Desync:** `WaterFountain` (Pool) and `RotatingCandyWheel` (Candy) have `userData={{ isCover: true }}` (block shots) but NO Rapier collider or AABB. `poolCanoe` / `kkKnife` / `toyFiretruck` use `rotation={[0, Math.PI/2, 0]}` with X-wide `fitBox` vs X-wide `CuboidCollider`. `InstancedSugarCubes` renders 6 ghost cubes without colliders. | Shots clip invisible hitboxes or pass through visible cover; Runners walk through solid-looking props. |

---

## 2. Sightline & Elevation Geometry Audit

### Elevation Occlusion Formula
For a Sniper at `(0, y_s, z_s)` firing over a cover's top south edge `(h_c, z_c)` toward a Runner at `z_r > z_c`:
```text
y_ray(z_r) = h_c - ((y_s - h_c) / (z_c - z_s)) * (z_r - z_c)
```
Target Runner heights: **Standing ≈ 1.75m**, **Crouch ≈ 1.05m**, **Prone ≈ 0.45m**.

### A. Spawn Bunker Sightline Audit
| Map | Tower `(y_s, z_s)` | Spawn `z` | Current Bunker `(z_south, h, width)` | `y_ray` at Spawn `z` | Flank Exposure | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Classic** | `(15.8, -46.2)` | `45.0` | `spawn-wall-m`: `(38.6, 2.5m, 6.2m)` | **1.50m** (Head exposed!) | 3.65m / 4.4m inner gaps + 7.1–7.35m outer gaps | **FAIL** |
| **ToyRoom** | `(14.8, -46.8)` | `46.0` | `toy-spawn-box`: `(42.2, 2.7m, 9.5m)` | 2.18m (Safe behind box only) | **8.05m wide open on BOTH left & right** | **FAIL** |
| **Kitchen / Pool / Candy** | `(15.0, -48.8)` | `48.0` | `kit-bread-basket`: `(43.8, 2.7m, 9.6m)` | 2.14m (Safe behind box only) | **8.0m wide open on BOTH left & right** | **FAIL** |

### B. Sniper Tower Deck Lip Self-Occlusion Audit
| Map | `sniperTowerPos` | Deck/Parapet Front Lip `(y, z)` | Ground Blind-Spot Limit (`y = 0`) | Recommended `sniperTowerPos` Fix |
| :--- | :--- | :--- | :--- | :--- |
| **Classic** | `[0, 15.8, -46.2]` | Parapet `(14.85, -45.525)` | `z = -35.0` (**11.0m blind**) | `[0, 15.8, -45.65]` (reduces blind spot to `< 2.5m` under gate) |
| **ToyRoom** | `[0, 14.8, -46.8]` | Shelf `(13.975, -45.1)` | `z = -16.3` (**30.7m visually occluded!**) | `[0, 14.8, -45.25]` (and align `SniperTowerAvatar` to `-45.4`) |
| **Kitchen / Pool / Candy** | `[0, 15.0, -48.8]` | Shelf `(14.25, -47.1)` | `z = -14.8` (**34.2m visually occluded!**) | `[0, 15.0, -47.25]` (and align `SniperTowerAvatar` to `-47.4`) |

### C. Final Killzone Cover Angle Audit
At `10–12m` from the Sniper Tower (`y_s ≈ 15m`), the firing angle is **51°–57° downward**. Any cover shorter than `1.8m` yields `y_ray < 0.45m` within `0.5m` behind the cover, meaning **knee-high props (`0.9m–1.1m`) provide zero protection even when prone**. Final-staging covers at `z = -35` to `-38` must be **`1.9m–2.2m` tall** (yielding `y_ray ≈ 0.9–1.2m` at `0.7m` behind cover — safe if crouched tight, exposed if standing or peeking wide).

---

## 3. Map-by-Map Audit & Exact Coordinate-Level Fixes

Target cover rhythm for fair asymmetric gameplay (assuming ~6–7 m/s Runner sprint, ~1.5–2.0s Sniper bolt-cycle):
- **Left Lane (Heavy / Safe):** 7–10m hops, tall `2.4m–3.4m` full-body cover, slower zig-zag path.
- **Center Lane (Risky / Fast):** 10–13m hops, `1.3m–1.6m` crouch cover, direct line to Medkit & Safe Gate (never > 14m dead zone).
- **Right Lane (Crouch / Prone / Breakable):** 8–11m hops, low `0.85m–1.25m` pipes/sandbags + breakable crates, rewards stance discipline and stealth.

---

### Map 1: Classic — Rain-Soaked Detention Compound (`classic`)
- **Playable Bounds:** `x: [-23.6, +23.6]` (47.2m wide), `z: [+45.0 -> -46.0]` (91m run)
- **Estimated Play Time:** 45–75 seconds per round
- **3-Lane Differentiation Score:** **8/10** (Best baseline differentiation, but mid-lane and final-zone spacing break down).

#### Current vs. Fixed Layout Diagram (Top-Down, North = Top)
```text
x: -24        -12         0         +12        +24
   |===========|==[GATE]==|===========|   z = -46  [Tower @ (0, 15.8, -45.65)]
   |           |  *OPEN*  |           |
   |   [FL-L*] |  (9.5m)  | [FL-R*]   |   z = -36  *Raise FL-L/R to h=2.0m, move to x=±7.5
   |           |          |   [R-CNT] |   z = -34
   |  [L-5]    |  [M-4]   |           |   z = -28 / -24
   |           |          | [R-P3]    |   z = -23
   | [L-4]     |  [M-3]   |   [SB3]   |   z = -17.5 / -13
   |    [L-3b] |          | [R-P2]    |   z = -11 / -7.2
   | [L-3a]    |  [MED*]  | [SB2]     |   z = -2.5 / +0.2 *Raise mid-med-cover to h=1.55m
   |           |          |   [R-W1]  |   z = +4.0
   |    [L-2b] |  [M-2]   |   [SB1]   |   z = +8.5 / +13
   | [L-2a]    |          | [R-P1]    |   z = +13.5 / +17
   |    [L-1b] |  [M-1]   |           |   z = +22 / +24
   | [L-1a]    |  [M-0*]  | [SB0]     |   z = +27.5 / +30.5 *ADD mid-0 to fix 15m gap
   |=[SW-L*]==[SW-M*]==[SW-R*]=|      |   z = +39  *Widen & raise spawn bunkers
   |           [RUNNER SPAWN]         |   z = +45
```

#### Top Flaws & Exact Coordinate-Level Fixes (`src/game/mapData.ts`)
1. **Spawn Bunker Gaps & Low Center Wall:** `spawn-wall-m` (`h = 2.5m`) exposes heads at `z = 45`, and 3.65m–7.35m gaps allow instant spawn picks.
   - **Fix `spawn-wall-l`:** `position: [-14.0, 1.75, 39.5]`, `size: [14.0, 3.5, 1.2]` (`x: [-21.0, -7.0]`, leaves 2.6m side exit at West wall).
   - **Fix `spawn-wall-m`:** `position: [0, 1.65, 39.2]`, `size: [10.0, 3.3, 1.2]` (`x: [-5.0, +5.0]`, raises `y_ray` at `z = 45` to `2.46m` — full standing protection; tightens inner exit gaps to 2.0m).
   - **Fix `spawn-wall-r`:** `position: [14.0, 1.75, 39.5]`, `size: [14.0, 3.5, 1.2]` (`x: [+7.0, +21.0]`).
2. **Mid-Lane Opening 14.9m Dead Zone (`z = 37.4 -> 22.5`):**
   - **Add `mid-0`:** `{ id: 'mid-0', position: [2.8, 0.75, 30.5], size: [4.4, 1.5, 1.0], material: 'concrete', corridor: 'mid' }` — cuts opening sprint to `7.7m` + `7.5m`.
3. **Medkit Crouch Exposure (`mid-med-cover` at `z = 0.2`, `h = 1.24m`):** Crouching at `medkitPos = [0, 0.5, 2]` gets headshotted (`y_ray = 0.82m`).
   - **Fix `mid-med-cover`:** `position: [0, 0.8, 0.6]`, `size: [4.2, 1.6, 0.9]` (`y_ray` at `z = 2` becomes `1.30m` — safe while crouching, exposed if standing).
4. **Mid-Lane 21.5m Final Dead Zone (`z = -24.5 -> -46`) & Useless `final-low-l/r` (`h = 0.9m`):**
   - **Add `mid-5`:** `{ id: 'mid-5', position: [-2.2, 0.9, -32.5], size: [4.4, 1.8, 1.0], material: 'hazard', corridor: 'mid' }` — breaks the 21.5m sprint into `8.0m` + `13.5m` (or `4.0m` to final flank).
   - **Fix `final-low-l`:** `position: [-7.5, 1.0, -36.0]`, `size: [4.2, 2.0, 1.0]` (`y_ray` at `0.7m` behind = `1.04m`, genuine crouch cover!).
   - **Fix `final-low-r`:** `position: [7.5, 1.0, -36.0]`, `size: [4.2, 2.0, 1.0]`.
   - **Update `CORRIDOR_WAYPOINTS.right`:** Route through `right-container-low` (`[18.5, 0, -31.8]`) -> `final-low-r` (`[7.5, 0, -34.6]`) -> Gate, eliminating the dead-weight container.
5. **Sniper Tower Parapet Blind Spot:**
   - **Fix `MAP_BOUNDS.sniperTowerPos`:** `[0, 15.8, -45.65]` (reduces gate blind spot from 11m to < 2.5m).

---

### Map 2: Toy Room (`toyroom`)
- **Playable Bounds:** `x: [-12.8, +12.8]` (25.6m wide), `z: [+46.0 -> -47.0]` (93m run)
- **Estimated Play Time:** 45–65 seconds per round
- **3-Lane Differentiation Score:** **3/10** (Left & Right are mirror clones; Left drops to 0.72m prone cover; Center has a 25.25m dead zone).

#### Current vs. Fixed Layout Diagram (Top-Down, North = Top)
```text
x: -12.8       -6         0         +6        +12.8
   |===========|==[GATE]==|===========|   z = -47  [Tower @ (0, 14.8, -45.25)]
   |   [B-L*]  |  (9.5m)  |  [B-R*]   |   z = -37  *Replace 1.1m balls w/ 2.0m plush/block forts
   |           |  [BLK-M] |           |   z = -28
   |=====[TRAIN TRACK 2 @ z=-24]======|   z = -24  *MOVE bar2-l/r south to z=-20.5 (STOP CLIPPING!)
   |  [BAR2-L*]|  [M-TR*] | [BAR2-R*] |   z = -20.5 *ADD mid cover @ z=-17.5 (breaks 25m dead zone)
   |=====[TRAIN TRACK 1 @ z=-12]======|   z = -12
   |  [BAR1-L] |  [M-Z3*] | [BAR1-R]  |   z = -8.5 *ADD mid cover @ z=-6.5
   |  [CRYN->H*]| [LEGO-M]| [PILW-R]  |   z = +4.0 / -1.5 *Raise Left crayons to 2.4m Toy Chest!
   |           |  [BOOKS] |           |   z = +11.5
   |  [FTRUCK] | [M-1B*]  | [DRUM-R]  |   z = +19.5 *ADD mid cover @ z=+20.5 (fixes 15.1m gap)
   |  [ABC-L]  |  [TEDDY] | [RUBIK-R] |   z = +29.5 / +34
   |=[SW-L*]==[TOY-SPAWN-BOX]==[SW-R*]|   z = +41.5 *Add flank spawn boxes
   |           [RUNNER SPAWN]         |   z = +46
```

#### Top Flaws & Exact Coordinate-Level Fixes (`src/game/mapData.ts` & `src/game/ToyRoomMap.tsx`)
1. **Train Clipping Through Static Barricades (CRITICAL):** Track 2 at `z = -24` collides with `toy-lego-bar2-l` (`z = -23.5`) and `toy-lego-bar2-r` (`z = -24.5`).
   - **Fix `toy-lego-bar2-l`:** Move south of Track 2 to `position: [-7.8, 1.15, -20.2]`, `size: [5.0, 2.3, 1.3]` (clears Track 2 by `2.2m` and keeps Left Lane tall/heavy!).
   - **Fix `toy-lego-bar2-r`:** Move north of Track 2 (or south) to `position: [7.6, 0.6, -20.5]`, `size: [4.8, 1.2, 1.3]` (crouch-height Right Lane identity, clears Track 2 by `1.9m`!).
2. **Mid-Lane 25.25m Dead Zone (`z = -2.05 -> -27.3`) & 15.1m Opening Gap (`z = 28.2 -> 13.1`):**
   - **Add `toy-mid-1b`:** `{ id: 'toy-mid-1b', position: [1.8, 0.72, 20.5], size: [4.2, 1.44, 1.4], material: 'containerBlue', corridor: 'mid' }` (splits 15.1m gap into `7.0m` + `6.7m`).
   - **Add `toy-mid-z3a`:** `{ id: 'toy-mid-z3a', position: [-1.6, 0.72, -7.2], size: [4.4, 1.44, 1.2], material: 'hazard', corridor: 'mid' }` (south of Track 1).
   - **Add `toy-mid-z3b`:** `{ id: 'toy-mid-z3b', position: [1.8, 0.75, -18.0], size: [4.4, 1.5, 1.2], material: 'containerRed', corridor: 'mid' }` (between Track 1 & Track 2 — creates thrilling jump-between-tracks rhythm!).
3. **8.05m Exposed Spawn Flanks:**
   - **Fix `toy-spawn-box`:** Widen to `position: [0, 1.45, 41.5]`, `size: [11.0, 2.9, 1.4]` (`x: [-5.5, +5.5]`).
   - **Add `toy-spawn-l` & `toy-spawn-r`:**
     - `{ id: 'toy-spawn-l', position: [-9.8, 1.45, 41.5], size: [4.6, 2.9, 1.4], material: 'concrete', corridor: 'left' }` (`x: [-12.1, -7.5]`, leaves 2.0m exit gap).
     - `{ id: 'toy-spawn-r', position: [9.8, 1.45, 41.5], size: [4.6, 2.9, 1.4], material: 'concrete', corridor: 'right' }` (`x: [+7.5, +12.1]`).
4. **3-Lane Differentiation Fix:**
   - **Left Lane (Heavy/Safe):** Raise `toy-crayons-l` (`h = 0.72m`!) to a tall stacked Toy Chest/Blocks: `position: [-7.6, 1.25, 5.0]`, `size: [5.0, 2.5, 1.8]`; raise `toy-lego-bar-l` to `position: [-8.4, 1.2, -8.5]`, `size: [4.8, 2.4, 1.3]`.
   - **Right Lane (Crouch/Prone/Breakable):** Lower `toy-rubik-r` to crouch height `size: [3.2, 1.4, 2.6]` (`y = 0.7`), lower `toy-lego-bar-r` to prone/crouch `position: [8.4, 0.55, -8.5]`, `size: [4.8, 1.1, 1.3]`, and lean on breakable cardboard crates (`crates`) along `x = +6..+10`.
5. **Zone 4 Useless 1.1m Balls (`toy-ball-l/r`) & Shelf Self-Occlusion:**
   - **Fix `toy-ball-l`:** `position: [-6.0, 1.0, -37.0]`, `size: [3.4, 2.0, 1.6]` (Giant Plush/Block Fort — real crouch cover 10m from Gate).
   - **Fix `toy-ball-r`:** `position: [6.0, 1.0, -37.5]`, `size: [3.4, 2.0, 1.6]`.
   - **Fix `TOYROOM_BOUNDS.sniperTowerPos`:** `[0, 14.8, -45.25]`.
6. **Visual-to-Collider Check:** Verify `toy-firetruck` (`rotation={[0, Math.PI / 2, 0]}` in `ToyRoomMap.tsx:595`) aligns its long 6.6m axis with the collider's X-axis (`6.4m`) rather than Z-axis (`2.6m`).

---

### Map 3: Giant Kitchen Counter (`kitchen`)
- **Playable Bounds:** `x: [-12.8, +12.8]` (25.6m wide), `z: [+48.0 -> -49.0]` (97m run)
- **Estimated Play Time:** 45–70 seconds per round
- **3-Lane Differentiation Score:** **4/10** (Left drops to 1.3m plates; Center vanishes completely after `z = -3.5`; Right has tall 3.4m milk carton + 2.2m mug).

#### Top Flaws & Exact Coordinate-Level Fixes (`src/game/mapData.ts` & `src/game/KitchenMap.tsx`)
1. **Mid-Lane 44.7m Dead Zone (`z = -4.3 -> -49`) & Lazy Susan Waypoint Collision:**
   - `RotatingLazySusan` sits at `[0, 0, -22]` (radius `3.6m`, `z: [-25.6, -18.4]`), but `KITCHEN_COVERS` has zero mid cover from `z = -4.3` to `-49`, and `KITCHEN_WAYPOINTS.mid` walks bots straight through `[0, 0, -22]`.
   - **Add `kit-mid-z3a`:** `{ id: 'kit-mid-z3a', position: [1.5, 0.72, -11.5], size: [4.2, 1.44, 1.4], material: 'concrete', corridor: 'mid' }` (cuts `kit-choco-m` -> Lazy Susan gap from `14.1m` to `6.5m` + `6.2m`).
   - **Add `kit-mid-z3b`:** `{ id: 'kit-mid-z3b', position: [-1.5, 0.85, -31.5], size: [4.2, 1.7, 1.4], material: 'hazard', corridor: 'mid' }` (cuts Lazy Susan -> Gate gap from `23.4m` to `5.2m` + `16.8m`, or `6.5m` to Zone 4 cover).
   - **Fix `KITCHEN_WAYPOINTS.mid`:** Route around Lazy Susan (`[4.4, 0, -22.0]` or `[-4.4, 0, -22.0]`) instead of `[0.0, 0, -16.0] -> [0.0, 0, -27.5]`.
2. **8.0m Exposed Spawn Flanks (`kit-bread-basket` only 9.6m wide):**
   - **Fix `kit-bread-basket`:** `position: [0, 1.45, 43.0]`, `size: [11.0, 2.9, 1.6]`.
   - **Add `kit-spawn-l` & `kit-spawn-r`:**
     - `{ id: 'kit-spawn-l', position: [-9.8, 1.45, 43.0], size: [4.6, 2.9, 1.6], material: 'concrete', corridor: 'left' }`
     - `{ id: 'kit-spawn-r', position: [9.8, 1.45, 43.0], size: [4.6, 2.9, 1.6], material: 'concrete', corridor: 'right' }`
3. **3-Lane Differentiation & 13–14m Side Gaps:**
   - **Left Lane (Heavy/Safe):** Raise `kit-plates-l` (`[ -8.2, 0.65, 3.5 ]`, `h = 1.3m`) to a tall Stacked Cookware Tower: `position: [-8.2, 1.25, 4.5]`, `size: [3.8, 2.5, 3.2]`; raise `kit-toaster-l` from `h = 1.9m` to `h = 2.4m` (`y = 1.2`).
   - **Right Lane (Crouch/Prone/Breakable):** Lower `kit-spice-r` (`h = 1.9m`) to `position: [8.0, 0.65, -13.0]`, `size: [4.4, 1.3, 1.6]`, and lower `kit-mug-r` (`h = 2.2m`) to `position: [7.6, 0.65, -28.0]`, `size: [3.4, 1.3, 2.4]`.
4. **Zone 4 Useless 1.1m Sugar Cubes (`kit-sugar-l/r`) & Ghost Instanced Cubes:**
   - **Fix `kit-sugar-l`:** `position: [-5.6, 1.0, -39.0]`, `size: [3.2, 2.0, 1.8]` (Stacked Sugar Cube Wall).
   - **Fix `kit-sugar-r`:** `position: [5.6, 1.0, -39.5]`, `size: [3.2, 2.0, 1.8]`.
   - **Fix `InstancedSugarCubes` (`KitchenMap.tsx:130-139`):** Remove the 3 center ghost cubes (`[0.4, -36.5]`, `[-1.2, -42.0]`, `[2.6, -43.5]`) or give them colliders; cluster the remaining cubes tightly onto `kit-sugar-l/r` footprints.
5. **Sniper Shelf Self-Occlusion:**
   - **Fix `KITCHEN_BOUNDS.sniperTowerPos`:** `[0, 15.0, -47.25]` (and move `SniperTowerAvatar` to `[0, 14.18, -47.4]`).

---

### Map 4: Pool Party (`pool`) & Map 5: Candy Land (`candy`)
- **Current Architecture Problem:** Both maps reuse `KITCHEN_COVERS` + `KITCHEN_WAYPOINTS` verbatim, **AND** `getObstacleAABBs()` (`mapData.ts:190`) mistakenly loads `MAP_COVERS` (Classic!) for both maps!
- **Playable Bounds:** `x: [-12.8, +12.8]`, `z: [+48.0 -> -49.0]` (97m run).

#### Critical Fixes Specific to Pool Party (`PoolPartyMap.tsx` + `mapData.ts`)
1. **Fix `getObstacleAABBs()` (`mapData.ts:190`) IMMEDIATELY:**
   ```ts
   const covers =
     mapId === 'toyroom'
       ? TOYROOM_COVERS
       : mapId === 'kitchen' || mapId === 'pool' || mapId === 'candy'
       ? KITCHEN_COVERS // (or dedicated POOL_COVERS / CANDY_COVERS)
       : MAP_COVERS;
   ```
2. **Close the 44.7m Mid-Lane Dead Zone:** Since Pool Party has NO `RotatingLazySusan` at `z = -22`, adding `kit-mid-z3a` (`[1.5, 0.72, -11.5]`), a **center Pool Island/Fountain cover** `pool-mid-island` (`position: [0, 0.9, -22.0]`, `size: [4.6, 1.8, 2.8]`), and `kit-mid-z3b` (`[-1.5, 0.85, -31.5]`) makes the center lane playable.
3. **Add Colliders + AABBs to `WaterFountain`s (`PoolPartyMap.tsx:423-424`):** Currently at `[-5.5, 0, -20]` and `[5.5, 0, -24]` with `isCover: true` (blocks bullets) but NO physics collider. Wrap each in `<RigidBody type="fixed">` with `<CuboidCollider args={[1.2, 1.15, 1.2]} position={[0, 1.15, 0]} />` and register in AABBs (or shift them to `[-6.5, 0, -21]` / `[6.5, 0, -21]` to avoid blocking the new mid island).
4. **Fix Visual-to-Collider Mismatches:**
   - `kit-bread-basket` (`PoolPartyMap.tsx:352-353`): 2 cabanas (`fitBox={[5.4, 2.9, 3.4]}` at `x = ±3.0`) span `11.4m x 2.9m x 3.4m` vs collider `9.6m x 2.7m x 1.6m`. Match collider to `[11.0, 2.9, 3.0]` (or shrink cabana `fitBox` depth to `1.8m`).
   - `kit-rollpin-r` / `kit-choco-m` (`PoolPartyMap.tsx:386-394`): `poolCanoe` has `fitBox={[6.2, 1.2, 2.0]}` and `rotation={[0, Math.PI / 2, 0]}`. Verify orientation matches the `6.0(X) x 1.0(Z)` collider and lower height to `0.85m` so prone cover reads honestly.
   - Move decorative `poolPlant` (`x = ±12.6`) and `poolSpeaker` (`x = ±12.2, z = 40`) outside playable bounds (`x = ±13.6`) so Runners don't ghost through them.

#### Critical Fixes Specific to Candy Land (`CandyLandMap.tsx` + `mapData.ts`)
1. **Fix `getObstacleAABBs()` (`mapData.ts:190`)** (same blocker as Pool Party).
2. **Close the 44.7m Mid-Lane Dead Zone:** Same as Pool Party — Candy Land has NO Lazy Susan, so it desperately needs mid-lane covers at `z = -11.5`, `z = -22.0` (e.g., Giant Gumdrop / Gingerbread Arch `size: [4.6, 1.8, 2.6]`), and `z = -31.5`.
3. **Sync Hazard Colliders & Visuals:**
   - `RotatingCandyWheel` (`[-5.2, 0, -21]` & `[5.2, 0, -24]`): Has `userData={{ isCover: true }}` on the torus (floating `0.3m–4.5m` high) with NO collider. Add a base pedestal collider (`args={[0.9, 0.6, 0.9]}`) or place them on side lanes (`x = ±9.5`) as moving peek-windows.
   - `candyParkEntrance` (`[0, 0, 44]`): Sits right inside the spawn area behind `kit-bread-basket` (`z = 43`). Move it south to `z = 51.5` (framing the spawn wall behind Runners) so it doesn't clutter the spawn bunker sightline.
   - Move decorative `candyBench` (`x = ±12.8`) outward to `x = ±13.8` so they don't overlap the playable edge.

---

## 4. Pacing Chart & Final Safe Gate Tension

### Intensity Curve (0 = Safe Breath, 10 = Maximum Sniper Pressure)

```text
Intensity
10 |                                                            /==\  <- Final 9-10m Sprint
 8 |                                                  /---\    /    \    (High tension, fair!)
 6 |                            /---\       /---\    /     \__/      \__ [SAFE GATE]
 4 |             /---\         /     \_____/     \__/  ^Zone 4 Staging
 2 |    ___     /     \_______/       ^Mid-Map          (h=2.0m cover @ z=-36..-39)
 0 |___/   \___/       ^Medkit         Hazard/Train
   +--------------------------------------------------------------------> Distance
    Spawn   Z1 (0-25m)   Z2 (25-55m)   Z3 (55-80m)     Z4 (80-97m)   Gate
```

### Zone-by-Zone Pacing & Audio/Narrative Beats
| Zone | Distance | Pacing Goal | Spatial Mechanism | Audio / Environmental Cue |
| :--- | :--- | :--- | :--- | :--- |
| **Spawn** | `0–6m` | Orientation & lane choice (Intensity 1) | Full-width bunker (`h = 2.9–3.5m`) with 2m exit gaps | Low tension bed; Sniper laser sweeps visible above bunker rim |
| **Zone 1** | `6–28m` | Rhythm establishment (Intensity 4) | 8–10m hops; clear visual read of Left (tall) vs Mid (low/fast) vs Right (prone/breakable) | First bolt-action crack; environmental theme props frame lanes |
| **Zone 2** | `28–55m` | Risk-reward inflection (Intensity 6) | Central Medkit checkpoint (`h = 1.6m` crouch cover); breakable crates on Right | Subtle pulse/heartbeat near Medkit; shatter SFX on crate hits |
| **Zone 3** | `55–80m` | Dynamic disruption (Intensity 7–8) | Moving train / Lazy Susan / steam pot / fountains force timing windows | Train horn / steam hiss / water splash telegraph 1.5s before peak |
| **Zone 4** | `80–97m` | Climax & Gate Escape (Intensity 9–10) | **Last-breath staging cover** (`h = 2.0m` at `z = -36..-39`) -> clean **9–10m final sprint** into opening Safe Gate | Gate siren/hydraulics swell as `gateOpenRatio` climbs; unobstructed Sniper sightline from forward-lip tower |

---

## 5. Summary of Open Concerns for Cross-Discipline Handoff
- **Gameplay Programmer (`mapData.ts`):** Fix `getObstacleAABBs()` line 190 for `'pool'` and `'candy'` before any playtest — bots are currently using Classic AABBs on those two maps.
- **Technical Artist / Gameplay Programmer:** Verify `NormalizedModel` axis-rotation order on `rotation={[0, Math.PI / 2, 0]}` props (`toy-firetruck`, `poolCanoe`, `kkKnife`) against their X-wide `CuboidCollider`s.
- **Level / Systems Follow-Up:** Split `POOL_COVERS` and `CANDY_COVERS` from `KITCHEN_COVERS` in a follow-up pass so each theme has unique lane geometry rather than reskinned identical cover footprints.
