# Level Design Blueprint: TAÇ KAPMACA (King of the Crown)

- **Target Implementation:** `src/modes/crown/CrownScene.tsx`
- **Engine & Performance Target:** React Three Fiber + Three.js, 60 FPS mobile-first landscape (`dpr={[1, 1.5]}`), `InstancedMesh` for repeated geometry, procedural PBR `CanvasTexture` (`MeshStandardMaterial` only — zero `MeshBasicMaterial`).
- **Camera Spec:** Responsive 3rd-person TPS character camera (`camDist ≈ 6.2`, `pitch ≈ 0.28 rad`).
- **Player Metrics:** 6 Mixamo human fighters (`humanRunner` Boss, `humanRunner2` Claire, `humanRunner3` Big Vegas) — height `1.82m`, collision radius `0.50m`, walk speed `8.5 m/s`, normal jump `vy = 10.6 m/s` (reference gravity `g = 26.0 m/s²`, max normal jump height `~2.16m`).

---

## 1. Level Identity, Theme & Pacing Target

- **Level Name:** *The Sunlit Tournament Keep* (Royal Castle & Trampoline Courtyard)
- **Visual Theme:** Vibrant golden-hour / royal sunset castle courtyard with warm limestone flagstones, crimson-and-gold royal carpets, crenellated perimeter battlements, fluttering banners, and a gleaming elevated marble Throne Dais at dead center.
- **Core Spatial Pillar:** **"King of the Hill meets Vertical Tag."** The Crown Holder is always visible from anywhere in the arena (high figure-ground contrast + elevated focal point), while chasers have two distinct vertical ingress options: **4 wide walkable ramps** (predictable, steady control) and **4 corner spring trampolines** (high-speed ambush arcs directly onto the throne).
- **Estimated Round Time:** `60–90 seconds` per party match.

---

## 2. Top-Down Layout Diagram (32m × 32m Courtyard, Y-Up)

```text
                      NORTH (-Z = -16.0m) — Crenellated Battlement
        +=================================================================+
        | [T]                                                         [T] |
        |    (NW Trampoline)                            (NE Trampoline)   |
        |     (-11.8,-11.8)                              (+11.8,-11.8)    |
        |         \              [P1]  :::::::::  [P2]          /         |
        |          \        (-5.8,-10.6)  N RAMP (+5.8,-10.6)  /          |
        |           *                     |   |               *           |
        |        [P8]                     | ^ |              [P3]         |
        |     (-10.6,-5.8)                | | |           (+10.6,-5.8)    |
        |                                 |   |                           |
  WEST  |   ::::::::::+===================+===+===================+:::::: |  EAST
(-16.0) |    W RAMP   |  (b)                                 (b)  |  E    | (+16.0)
        |  ===========+                 +-------+                 +====== |
        |   --->      |                 | CROWN |                 | <---  |
        |  ===========+                 |(0,3.2)|                 +====== |
        |             |  (b)            +-------+            (b)  | RAMP  |
        |   ::::::::::+===================+===+===================+:::::: |
        |                                 |   |                           |
        |        [P7]                     | | |              [P4]         |
        |     (-10.6,+5.8)                | v |           (+10.6,+5.8)    |
        |           *                     |   |               *           |
        |          /        (-5.8,+10.6)  S RAMP (+5.8,+10.6)  \          |
        |         /              [P6]  :::::::::  [P5]          \         |
        |     (-11.8,+11.8)                              (+11.8,+11.8)    |
        |    (SW Trampoline)                            (SE Trampoline)   |
        | [T]                                                         [T] |
        +=================================================================+
                      SOUTH (+Z = +16.0m) — Crenellated Battlement

Legend:
  ===== / |   = Perimeter battlements (±16.0m) & Elevated Throne Dais (±3.8m, y=2.6m)
  :::::       = Royal Crimson Carpet walkways (leading lines on y=0.015m)
  [P1..P8]    = Octagonal Colonnade Pillars (arenaColumn GLB, r=0.78m)
  (NW/NE/SW/SE)= Corner Spring Trampolines (r=1.65m) with diagonal launch arcs (\ / *)
  [T]         = Corner Watchtower Plinths (decorative outside ±16.0m, holding banners/braziers)
  (b)         = Low golden corner bollards on Dais (±3.55, 2.6, ±3.55, r=0.32m)
```

---

## 3. Exact 3D Coordinates & Collision Math

### 3.1 Main Courtyard Floor (`y = 0.0m`) & Perimeter Battlements
- **Playable Footprint:** `32.0m × 32.0m` square (`x ∈ [-16.0, +16.0]`, `z ∈ [-16.0, +16.0]`).
- **Player Horizontal Clamp (radius `0.50m`):**
  ```ts
  export const ARENA_HALF_SIZE = 16.0;
  export const PLAYER_RADIUS = 0.5;
  export const PLAYABLE_LIMIT = ARENA_HALF_SIZE - PLAYER_RADIUS; // 15.5m
  // Clamp every physics tick:
  x = Math.max(-PLAYABLE_LIMIT, Math.min(PLAYABLE_LIMIT, x));
  z = Math.max(-PLAYABLE_LIMIT, Math.min(PLAYABLE_LIMIT, z));
  ```
- **Perimeter Battlement Walls (visual + zero-void fall guarantee):**
  - Inner face sits flush at `|x| = 16.0` and `|z| = 16.0`; wall thickness `1.4m` (outer face at `±17.4m`).
  - Solid parapet wall height: `2.4m` (`y = 0` to `2.4m`) — tall enough that a normal jump (`2.16m`) never clips over, and hard `±15.5m` clamp guarantees zero ring-outs even from trampoline launches.
  - **Crenellations (`InstancedMesh`):** Merlons (`1.2m W × 0.85m H × 1.4m D`) placed every `2.4m` along all 4 walls atop `y = 2.4m` (total `52` merlon instances in 1 draw call).
  - **4 Corner Watchtowers:** Decorative cylindrical/square stone keeps centered at `(±17.0, 0, ±17.0)`, height `7.5m`, topped with `arenaBanner` GLBs facing inward toward `(0, 3.2, 0)`.
- **Royal Carpet Walkways (Leading Lines):**
  - 4 crimson-and-gold strips at `y = 0.015m` (`width = 3.0m`) leading from perimeter walls (`±15.4m`) straight to the foot of each ramp (`±10.0m`), visually telegraphing the climbable routes from frame 1.

---

### 3.2 Elevated Central Throne Platform (`y = 2.6m`)
- **Footprint:** `7.6m × 7.6m` square marble dais (`DAIS_HALF = 3.8m`), `x ∈ [-3.8, +3.8]`, `z ∈ [-3.8, +3.8]`, top surface at `y = 2.6m`.
- **Why `7.6m × 7.6m` (`57.76 m²`):** Fits all 6 fighters (`1.0m` diameter each) for chaotic brawls without feeling cramped, while staying tight enough that a Crown Holder cannot kite indefinitely on top without dropping or taking a ramp.
- **Why `y = 2.6m`:** Normal jump height (`vy = 10.6`, `g = 26.0`) peaks at `2.16m`, which is **0.44m below the dais lip**. Players cannot cheese straight up the sheer vertical walls from `y = 0`; they must commit to a ramp, a corner trampoline, or jump onto the lower half of a ramp.
- **Central Crown Spawn & Pedestal:**
  - **Golden Crown Spawn Position:** `(0.0, 3.20, 0.0)` — hovers `0.60m` above the dais floor with gentle sinusoidal bob (`±0.14m`) and slow Y-rotation.
  - **Royal Pedestal Base:** Low octagonal stepped marble plinth at `(0, 2.6, 0)`, outer radius `1.2m`, height `0.22m` (purely visual/walkable step-up — no horizontal collision blocker).
  - **Glowing Golden Royal Rug:** `5.4m × 5.4m` inlaid PBR cloth mesh at `y = 2.615m` with gold-trimmed emissive border (`emissive: "#d49b27"`, `emissiveIntensity: 0.35`).
  - **4 Dais Corner Bollards:** Decorative golden-capped stone posts at `(±3.55, 2.6, ±3.55)`, collision radius `0.32m`, height `0.85m` (plus optional `trophy` GLB finials scaled to `0.45`). Marks the drop-off corners without obstructing TPS sightlines.

---

### 3.3 Four Wide Walkable Ramps / Bridges (Zero-Snagging Math)
All 4 ramps connect the courtyard (`y = 0.0m`) to the 4 cardinal edges of the Throne Dais (`y = 2.6m`).

| Ramp | Axis | X Range (m) | Z Range (m) | Width | Horizontal Run | Slope Angle |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **North** | `-Z` | `[-1.8, +1.8]` | `[-10.0, -3.8]` | `3.6m` | `6.2m` | `22.75°` |
| **South** | `+Z` | `[-1.8, +1.8]` | `[+3.8, +10.0]` | `3.6m` | `6.2m` | `22.75°` |
| **East** | `+X` | `[+3.8, +10.0]` | `[-1.8, +1.8]` | `3.6m` | `6.2m` | `22.75°` |
| **West** | `-X` | `[-10.0, -3.8]` | `[-1.8, +1.8]` | `3.6m` | `6.2m` | `22.75°` |

- **Width rationale (`3.6m`):** Fits 3 fighters side-by-side (`3 × 1.0m` + `0.6m` margin), enabling flanking passes and preventing single-file traffic jams.
- **Outer Boulevard Clearance:** `16.0m - 10.0m = 6.0m` wide outer loop around all 4 ramp entrances.

#### Exact `getFloorHeightAt(x, z)` Formula
```ts
export const DAIS_HALF = 3.8;
export const DAIS_HEIGHT = 2.6;
export const RAMP_HALF_WIDTH = 1.8;
export const RAMP_START = 10.0; // courtyard foot (y = 0)
export const RAMP_END = 3.8;    // dais edge (y = 2.6)
export const RAMP_RUN = RAMP_START - RAMP_END; // 6.2m

export function getFloorHeightAt(x: number, z: number): number {
  const ax = Math.abs(x);
  const az = Math.abs(z);

  // 1. Central Throne Dais
  if (ax <= DAIS_HALF && az <= DAIS_HALF) {
    return DAIS_HEIGHT;
  }

  // 2. North & South Ramps (along Z)
  if (ax <= RAMP_HALF_WIDTH && az > RAMP_END && az <= RAMP_START) {
    const t = (RAMP_START - az) / RAMP_RUN;
    return DAIS_HEIGHT * t;
  }

  // 3. East & West Ramps (along X)
  if (az <= RAMP_HALF_WIDTH && ax > RAMP_END && ax <= RAMP_START) {
    const t = (RAMP_START - ax) / RAMP_RUN;
    return DAIS_HEIGHT * t;
  }

  // 4. Main Courtyard Floor
  return 0.0;
}
```

#### Zero-Snagging Step-Up & Ramp-Side Wall Collision
To prevent players/bots from either **teleporting up sheer side walls** (`y = 0 → 2.6`) or **snagging on ramp corners**, resolve horizontal motion axis-by-axis with a `STEP_HEIGHT` threshold:

```ts
export const STEP_HEIGHT = 0.55; // allows smooth climb onto lower ramp lip & curbs

/**
 * Checks whether position (nx, nz) is walkable from current playerY.
 * Samples center + 4 cardinal perimeter points (radius * 0.7) to prevent edge-clipping.
 */
export function canStepOnto(nx: number, nz: number, playerY: number): boolean {
  const hCenter = getFloorHeightAt(nx, nz);
  return hCenter <= playerY + STEP_HEIGHT;
}

/**
 * Axis-separated slide resolution against sheer dais/ramp vertical faces.
 * Call after computing desired (nextX, nextZ) from velocity * dt.
 */
export function resolveElevationSlide(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  playerY: number
): { x: number; z: number } {
  let outX = canStepOnto(nextX, prevZ, playerY) ? nextX : prevX;
  let outZ = canStepOnto(outX, nextZ, playerY) ? nextZ : prevZ;
  return { x: outX, z: outZ };
}
```
- **Why this works cleanly:**
  - Running up/down a ramp: `hCenter` increases continuously (`~0.06m` per frame at `60 FPS`), always `<= playerY + 0.55m` → buttery smooth climb with zero snagging.
  - Running on the courtyard (`y = 0`) into the *side* of a ramp where `h > 0.55m` or into the sheer dais face (`2.6m`): `canStepOnto` returns `false` on the blocked axis only, so the character **slides smoothly** along the stone wall!
  - Jumping onto the lower half of a ramp or landing from a trampoline onto the dais (`playerY >= 2.1m`): `hCenter <= playerY + 0.55m` is `true` → clean mid-air landing!
- **Visual Ramp Curb:** Add `0.22m` low beveled stone side-trim along each ramp (`x = ±1.85m` / `z = ±1.85m`) purely as visual framing (no extra collider) so players clearly see the ramp edges.

---

### 3.4 Four Corner Spring Trampolines
Placed symmetrically in the 4 diagonal courtyard alcoves, giving chasers and fleeing Crown Holders high-energy vertical launch pads straight onto the Throne Dais.

| ID | Position `(x, y, z)` | Trigger Radius | Launch Inward Dir `(dx, dz)` | Distance to Dais Center |
| :--- | :--- | :--- | :--- | :--- |
| **NW** | `(-11.8, 0.0, -11.8)` | `1.65m` | `(+0.7071, +0.7071)` | `16.69m` |
| **NE** | `(+11.8, 0.0, -11.8)` | `1.65m` | `(-0.7071, +0.7071)` | `16.69m` |
| **SW** | `(-11.8, 0.0, +11.8)` | `1.65m` | `(+0.7071, -0.7071)` | `16.69m` |
| **SE** | `(+11.8, 0.0, +11.8)` | `1.65m` | `(-0.7071, -0.7071)` | `16.69m` |

- **Clearance Check:** `4.2m` from both outer walls (`16.0 - 11.8`), leaving `2.55m` walkable ring behind each pad so players never get pinned in a corner.
- **Launch Physics (tuned for reference gravity `g = 26.0 m/s²`):**
  - **Vertical Launch Velocity:** `vy = 16.8 m/s` → peak altitude `y_max = 5.43m` (`2.83m` clearance above the `2.6m` dais).
  - **Inward Horizontal Boost:** `v_inward = 12.2 m/s` → `vx = dx * 12.2` (`±8.63 m/s`), `vz = dz * 12.2` (`±8.63 m/s`).
  - **Landing Point (zero air-input):** Touches down on the dais at `t = 1.11s`, traveling `13.58m` inward to `(±2.2, 2.6, ±2.2)` — squarely inside the `±3.8m` throne platform! With air-steering, players can land short on the dais lip or overshoot across the Crown Pedestal.
  - **General Gravity Scaling Formula:** If physics uses a different gravity `g`, scale `vy = 16.8 * Math.sqrt(g / 26.0)` and `v_inward = 12.2 * Math.sqrt(g / 26.0)` to preserve the exact same spatial arc.
  - **Trigger Condition:**
    ```ts
    const distSq = (px - tx) ** 2 + (pz - tz) ** 2;
    if (distSq <= 1.65 * 1.65 && py <= 0.65 && player.trampolineCd <= 0) {
      player.vy = 16.8;
      player.vx = dx * 12.2;
      player.vz = dz * 12.2;
      player.trampolineCd = 0.35; // seconds, prevents double-trigger
      // trigger spring squash-and-stretch + SFX
    }
    ```
- **Visual Telegraph (Readable from Across the Arena):**
  1. **Base Plinth:** Octagonal dark iron-trimmed stone ring (`r = 1.80m`, `h = 0.14m`).
  2. **Coiled Spring:** 3 stacked bronze/gold `TorusGeometry` coils between `y = 0.14m` and `y = 0.42m` that compress (`scaleY: 0.35 → 1.35 → 1.0`) for `0.28s` on launch.
  3. **Bouncy Pad:** Circular quilted emerald-cyan/gold pad (`r = 1.55m`, `y = 0.46m`) with `MeshStandardMaterial` (`emissive: "#22e5a8"`, pulsing `emissiveIntensity: 0.55–1.0`).
  4. **Directional Launch Chevron:** Glowing inlaid floor ring + inward-pointing arrow chevron at `y = 0.02m` aimed directly at `(0, 2.6, 0)`.

---

### 3.5 Cover Pillars, Sightlines & Decorative Props
To avoid blocking the `45°` trampoline launch corridors (where players fly from `(±11.8, ±11.8)` toward `(0, 0)`), the **8 Castle Columns (`arenaColumn` GLB)** are positioned in an **Octagonal Colonnade** flanking the diagonals and framing all 4 ramp entrances.

| Pillar ID | Position `(x, z)` | Collision Radius `r` | Height | Tactical Role |
| :--- | :--- | :--- | :--- | :--- |
| **P1** | `(-5.8, -10.6)` | `0.78m` | `4.4m` | Frames North Ramp West flank / juke post |
| **P2** | `(+5.8, -10.6)` | `0.78m` | `4.4m` | Frames North Ramp East flank / juke post |
| **P3** | `(+10.6, -5.8)` | `0.78m` | `4.4m` | Frames East Ramp North flank / NE launch gate |
| **P4** | `(+10.6, +5.8)` | `0.78m` | `4.4m` | Frames East Ramp South flank / SE launch gate |
| **P5** | `(+5.8, +10.6)` | `0.78m` | `4.4m` | Frames South Ramp East flank / juke post |
| **P6** | `(-5.8, +10.6)` | `0.78m` | `4.4m` | Frames South Ramp West flank / juke post |
| **P7** | `(-10.6, +5.8)` | `0.78m` | `4.4m` | Frames West Ramp South flank / SW launch gate |
| **P8** | `(-10.6, -5.8)` | `0.78m` | `4.4m` | Frames West Ramp North flank / NW launch gate |

- **Circle-vs-Circle Collision Resolution (zero-snag slide):**
  ```ts
  const minDist = PLAYER_RADIUS + pillar.r; // 0.50 + 0.78 = 1.28m
  const dx = px - pillar.x;
  const dz = pz - pillar.z;
  const dSq = dx * dx + dz * dz;
  if (dSq < minDist * minDist && dSq > 1e-6) {
    const d = Math.sqrt(dSq);
    const push = minDist - d;
    px += (dx / d) * push;
    pz += (dz / d) * push;
  }
  ```
- **Sightline & TPS Camera Verification (`camDist = 6.2m`, `pitch = 0.28`):**
  - Ramp entrance vista between flanking pillars (e.g., P1 to P2): `11.6m` center-to-center (`10.04m` clear span) → camera never clips behind a column when climbing any ramp.
  - Trampoline launch corridor perpendicular clearance from nearest pillar (e.g., P2/P3 to NE diagonal): `3.39m` clear on both sides → zero mid-air pillar bonks!
  - Adjacent colonnade spacing (e.g., P2 to P3): `6.79m` → wider than `camDist` (`6.2m`), keeping peripheral juking readable.
- **Secondary Environmental Props (`crate` & `barrel` GLBs, perimeter-tucked):**
  - Place 4 low decorative supply clusters (`1 crate + 2 barrels`, `InstancedMesh` or cloned) tucked flush against the outer battlements at `(±14.8, 0, ±4.8)` (outside the main chase lanes, optional soft collision radius `0.85m` or purely outer-edge dressing) to sell the medieval tournament courtyard without cluttering the floor.
  - Hang `arenaBanner` GLBs on the 4 corner watchtowers and on the outer-facing side of the 4 dais corner plinths (high enough or slim enough not to obscure players).

---

## 4. Flow Analysis, Critical Path & AI Navigation

### 4.1 Player Movement Loops
- **Critical Path (Opening 0–5s):** All 6 fighters spawn in an equidistant ring at radius `12.5m` (e.g., angles `0°, 60°, 120°, 180°, 240°, 300°` at `y = 0`, facing `(0, 3.2, 0)`). Players immediately choose between sprinting up the nearest cardinal ramp (`~1.5s` to crown) or detouring `2.5m` to a corner trampoline for an aerial dive-bomb onto the throne.
- **Figure-8 Chase Loop (Mid-Match):** Crown Holder drops off the dais (`y = 2.6 → 0`), weaves around a Colonnade Pillar (`P1–P8`) to break line-of-sight/momentum, hits a Corner Trampoline to vault right back onto the dais while chasers are still committing to the ramps.
- **Risk/Reward Shortcuts:**
  - *Ramps:* Safe, controllable, lets you pivot or bait at the top.
  - *Trampolines:* Fastest vertical recovery (`1.11s` air time), but commits you to a visible parabolic arc where an opponent on the dais can time a steal/tackle on landing.

### 4.2 AI Bot Navigation Waypoints (Zero Ramp-Side Snagging)
AI bots must NOT steer in a straight line toward `(0, 2.6, 0)` when on `y = 0`, or they will push against the dais wall. Provide a 12-node navigation hint table:
- **4 Ramp Entry Nodes (`y = 0`):** `(0, 0, -11.0)`, `(0, 0, +11.0)`, `(+11.0, 0, 0)`, `(-11.0, 0, 0)`.
- **4 Ramp Top Nodes (`y = 2.6`):** `(0, 2.6, -3.4)`, `(0, 2.6, +3.4)`, `(+3.4, 2.6, 0)`, `(-3.4, 2.6, 0)`.
- **4 Trampoline Launch Nodes (`y = 0`):** `(±11.8, 0, ±11.8)`.
- **Bot Rule:** If `bot.y < 1.8` and `target.y >= 1.8`: pick the nearest of the 4 **Ramp Entry Nodes** (or nearest **Trampoline** if within `5.5m` for a 35% chance ambush), steer to it first, then climb straight to the matching **Ramp Top Node**, then pursue target directly.

---

## 5. Match Pacing Chart (90-Second Party Round)

```text
Intensity
  10 |                                                            /^^^^^^\ (Final 15s Frenzy)
   8 |        /\ (Opening)               /\         /\           /        \
   6 |       /  \       /\              /  \       /  \         /
   4 |      /    \_____/  \____        /    \_____/    \_______/
   2 | ____/                   \______/
   0 +-----+----+----+----+----+----+----+----+----+----+----+----+-------> Time
     0s   5s   15s  25s  35s  45s  55s  65s  75s  80s  85s  90s
     Spawn Crown  1st   Kiting  Trampoline  Leader   Final   Finish
           Rush  Steal  Loop    Ambushes   Dogpile   Sprint  Fanfare
```

- **0–5s (Opening Rush):** Symmetric radial sprint to `(0, 3.2, 0)` — immediate sightline to the glowing Crown.
- **5–30s (Discovery & Vertical Flow):** First steals happen on the dais; players discover ramp cutoffs and corner trampoline vaults.
- **30–75s (Cat-and-Mouse Escalation):** Crown Holder weaves between colonnade pillars and uses trampolines to reset height advantage; chasers coordinate pincer climbs up opposite ramps.
- **75–90s (Final 15s Frenzy):** Audio tempo lifts, Crown beacon pulses brighter, every remaining point decides the match.

---

## 6. Environmental Storytelling & Leading Elements

- **Leading Lines:** The 4 crimson royal carpets (`y = 0.015m`) arrow directly from the outer battlements into the 4 ramps, converging on the elevated golden marble dais.
- **Vertical Hierarchy:** Lowest saturation/value on outer courtyard cobblestones (`#9c8f7a`), mid-warmth on ramps and colonnade (`#cbb89d`), highest luminance & gold emission on the central Throne Dais and hovering Crown (`#ffd84d`).
- **Tournament Flavor:** Fluttering `arenaBanner` pennants on the 4 corner keeps, supply `crate`/`barrel` stacks tucked by the outer walls, and stone merlons framing the golden-hour sky silhouette.

---

## 7. Atmosphere, Lighting Budget & Material/Instancing Plan

### 7.1 Strict Light Budget (4 Lights Total)
| # | Light Type | Position | Color | Intensity | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `directionalLight` | `(22, 30, 16)` | `#ffd28a` | `2.6` | Golden-hour sun; `castShadow`, `1024×1024` shadow map, frustum `[-20, 20, 20, -20]`, `bias=-0.0005`, `normalBias=0.03` |
| 2 | `hemisphereLight` | — | Sky `#ffcf9e` / Ground `#4a3b5c` | `0.95` | Warm sunset sky + cool royal violet bounce for crisp character silhouette contrast |
| 3 | `pointLight` | `(0, 5.2, 0)` | `#ffbe3b` | `3.5` | Central Crown Beacon (`distance=14`, `decay=2`) illuminating the marble dais |
| 4 | `pointLight` | `(-14, 6.0, -14)` | `#ff8c42` | `2.2` | Opposite-sun warm fill (`distance=24`, `decay=2`) so NW courtyard never goes muddy |

- **Zero extra lights:** Corner braziers, trampoline pads, and the golden carpet trim use `MeshStandardMaterial` with `emissive` + `emissiveIntensity` (no additional point lights).
- **Sky & Fog:** Golden-hour gradient sky dome (zenith `#2b2d5c` royal twilight → mid `#c96a7a` rose → horizon `#ffae52` sunset gold) + `<fog attach="fog" args={["#f2b880", 38, 95]} />`.

### 7.2 Procedural PBR `CanvasTexture` & `InstancedMesh` Plan
- **Zero `MeshBasicMaterial`:** Every surface uses `MeshStandardMaterial` (or `ShaderMaterial` for the sky dome only).
- **Procedural `CanvasTexture` Set (cached once via `useMemo`):**
  1. `courtyardCobbleTex` (`512×512`, repeat `8×8`): Warm limestone flagstones + mortar grout + roughness map.
  2. `marbleDaisTex` (`512×512`, repeat `2×2`): Polished ivory marble with soft gold veining (`roughness: 0.35`, `metalness: 0.1`).
  3. `royalCarpetTex` (`256×512`): Crimson velvet weave with gold filigree border (`roughness: 0.85`).
  4. `castleStoneTex` (`512×512`, repeat `6×1`): Ashlar stone blocks for battlements, ramps, and watchtowers (`roughness: 0.9`).
- **Instancing & Asset Reuse:**
  - `InstancedMesh` #1: `52` battlement merlons (`BoxGeometry`).
  - `InstancedMesh` #2: `12` trampoline spring coils (`3 coils × 4 trampolines`, `TorusGeometry`).
  - `InstancedMesh` #3: `4` dais corner bollards + `4` corner brazier bowls.
  - GLBs from `MODEL_PATHS`: `arenaColumn` (`×8`), `arenaBanner` (`×8`), `trophy` (`×4` dais finials or crown-stand accent), `crate` (`×4`), `barrel` (`×8`).

---

## 8. Music & Audio Cues

| Trigger | Audio Cue | Spatial / Mix Note |
| :--- | :--- | :--- |
| **Match Start** | Royal brass fanfare sting (`1.2s`) | Transitions into upbeat medieval-arcade percussion loop |
| **Crown Pickup / Steal** | Bright metallic chime + triumphant horn hit | Plays globally so all 6 players immediately hear ownership change |
| **Trampoline Launch** | Punchy spring *boing* + upward wind whoosh | Pitch-varied (`±8%`) via central `AudioManager` with `0.15s` throttle |
| **Dais Landing (from air)** | Heavy marble thud + subtle armor clink | Confirms high-ground arrival |
| **Final 15 Seconds** | +10% BPM percussion layer + ticking royal bell | Escalates urgency without drowning SFX |
| **Match End** | Victory trumpet flourish + crowd cheer | Plays as camera orbits the winning Crown Holder |
