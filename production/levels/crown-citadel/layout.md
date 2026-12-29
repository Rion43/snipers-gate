# Level Design Document: Crown Citadel (`TAÇ KAPMACA` / King of the Crown)

- **Level ID:** `crown-citadel`
- **Game Mode:** TAÇ KAPMACA (King of the Crown — Tag / Hold-the-Crown Arena)
- **Theme:** Sunlit Mediterranean-Castle Courtyard — warm limestone ramparts, vaulted royal archway, trimmed boxwood garden islands, wooden supply crates, timber-and-stone sky-bridges, and four corner watchtowers.
- **Arena Footprint:** `36m × 36m` (`x ∈ [-18.0, +18.0]`, `z ∈ [-18.0, +18.0]`; playable interior `±17.4m`, outer parapet wall `±17.4m..±18.0m`).
- **Vertical Architecture:** True **3-Tier Multi-Surface Parkour Arena** (`Tier 1: 0.0m`, `Tier 2: 2.6m`, `Tier 3: 5.4m`) designed for `getFloorHeightAt(x, z, currentY)` so players can run **underneath** bridges, ramparts, and the central throne while others sprint **on top**.
- **Estimated Play Time:** `90–180 seconds` per match (fast-paced continuous vertical chase & juke loop).
- **Design Goal (Addressing v1 Feedback):** Eliminate the v1 "nowhere to run, nowhere to climb" trap by guaranteeing **at least 3 escape vectors** from every position on the map, **12 vertical climb options** (4 Throne Ramps, 4 Outer Stair-Ramps, 4 Crate-Stack Parkour climbs), and **6 launch pads** (4 Courtyard Trampolines + 2 Rampart High-Tier Bounce Pads).

---

## 1. Layout Diagrams

### 1.1 Top-Down Multi-Tier Layout (`36m × 36m`, `N = -Z`, `S = +Z`, `W = -X`, `E = +X`)

```text
  x=-18        -12.4        -6.0        0.0        +6.0        +12.4       +18
z=-18 +------------+--------------------------------------------+------------+
      | [NW TOWER] |======= NORTH RAMPART (y=2.6m) =============| [NE TOWER] |
-14.8 |  (y=5.4m)  |======= NORTH SKY-BRIDGE (y=5.4m) ==========|  (y=5.4m)  |
-12.4 +-----+------+  [CRATE]          |   |   [LAND][<==RAMP==]|------+-----+
      |     |  (T)                      |   |                          |     |
      |  W  |         +-----+           | N |           +-----+   (T)  |  E  |
      |  E  |         |HEDGE|           | R |           |HEDGE|        |  A  |
 -6.0 |  S  |  [^]    |y=1.1|           | A |           |y=1.1|  [CR]  |  S  |
      |  T  |  |R|    +-----+           | M |           +-----+        |  T  |
      |     |  |A|                 +----+---+----+                     |     |
      |  R  |  |M|   +-------------+  [THRONE]   +-------------+       |  R  |
  0.0 | [B] |  |P|   |== W RAMP == |  (y=2.6m)   | == E RAMP ==|  [L]  | [B] |
      |     |  [L]   +-------------+  UNDERPASS  +-------------+  |R|  |     |
      |  A  |                      +----+---+----+                |A|  |  A  |
      |  M  |         +-----+           | S |           +-----+   |M|  |  M  |
 +6.0 |  P  |  [CR]   |HEDGE|           | R |           |HEDGE|   |P|  |  P  |
      |  A  |         |y=1.1|           | A |           |y=1.1|   [v]  |  A  |
      |  R  |         +-----+           | M |           +-----+        |  R  |
      |  T  |  (T)                      | P |                     (T)  |  T  |
+12.4 +-----+------+  [==RAMP==>[LAND]  |   |          [CRATE]  |------+-----+
+14.8 | [SW TOWER] |======= SOUTH SKY-BRIDGE (y=5.4m) ==========| [SE TOWER] |
      |  (y=5.4m)  |======= SOUTH RAMPART (y=2.6m) =============|  (y=5.4m)  |
z=+18 +------------+--------------------------------------------+------------+

LEGEND:
  [NW/NE/SW/SE TOWER] : Tier 3 Watchtower Rooftops (y=5.4m, bottomY=5.0m, 5m×5m)
  ==== SKY-BRIDGE ==== : Tier 3 Sky-Bridges (y=5.4m, bottomY=5.0m, width 2.4m)
  ==== RAMPART ======= : Tier 2 Perimeter Ring (y=2.6m, bottomY=2.2m, width 2.8m)
  [THRONE]            : Tier 2 Central Dais (y=2.6m, bottomY=2.2m, ±3.8m) + Crown Spawn (0,2.6,0)
  UNDERPASS           : Tier 1 Vaulted Cross-Archway under Throne (y=0.0m, 5.2m wide, 2.2m tall)
  [==RAMP==] / [L]    : Outer Stair-Ramps (y=0.0→2.6m) + Flat Turn Landings (y=2.6m)
  [CRATE] / [CR]      : 2-Step Parkour Crates (y=1.2m → y=2.0m → Rampart y=2.6m)
  [HEDGE]             : Garden Planter Juke Islands (y=1.1m, 3m×3m, jumpable/loopable)
  (T)                 : Tier 1 Corner Courtyard Trampolines (y=0.0m → launches to Tier 3 / apex 6.2m)
  [B]                 : Tier 2 High-Tier Rampart Bounce Pads (y=2.6m → launches to Tier 3 / apex 6.6m)
```

### 1.2 Vertical Cross-Section (`z = -13.6` Looking North & `z = 0.0` Looking North)

```text
y=6.6m ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  [Bounce Pad Apex]
y=5.4m  [NW TOWER]======= NORTH SKY-BRIDGE (bottomY=5.0) =======[NE TOWER]   <-- TIER 3
        | (2.4m headroom above Tier 2)                                   |
y=2.6m  [W RAMPART]===[LAND][<==RAMP==]    [THRONE]    [CR2]    [E RAMPART]  <-- TIER 2
        | (2.2m headroom underpass)       / |    | \   [CR1]             |
y=1.1m  |             [HEDGE]           /   |ARCH|   \                   |
y=0.0m  +=====(T)=================(y=0)=====+====+=====(y=0)=====(T)=====+   <-- TIER 1
      x=-17.4  -11.0    -7.5         -3.8    0.0    +3.8         +11.0  +17.4
```

---

## 2. Multi-Surface Collision Contract (`getFloorHeightAt`)

To support running **underneath** the Throne, Ramparts, Watchtowers, and Sky-Bridges while others sprint **on top**, the physics controller evaluates all overlapping AABBs and ramps at `(x, z)`:

- **Player Envelope:** Height `1.8m`, radius `0.45m`, step-up tolerance `STEP_UP = 0.55m`.
- **Floor Query (`getFloorHeightAt(x, z, currentY)`):**
  1. Start with `bestY = 0.0` (courtyard floor).
  2. For every platform box containing `(x, z)`: if `box.topY <= currentY + STEP_UP`, set `bestY = max(bestY, box.topY)`.
  3. For every ramp containing `(x, z)`: compute `t = clamp((coord - startCoord) / (endCoord - startCoord), 0, 1)` and `rampY = startY + t * (endY - startY)`. If `rampY <= currentY + STEP_UP`, set `bestY = max(bestY, rampY)`.
  4. Return `bestY`.
- **Ceiling Query (`getCeilingHeightAt(x, z, currentY)`):**
  - Return the minimum `bottomY` among all boxes/ramps containing `(x, z)` where `bottomY > currentY + 0.25`. Prevents players jumping underneath a bridge or rampart from snapping up through the underside.
- **Minimum Clearance Guarantee:**
  - Under Tier 2 (Throne Archway & Under-Rampart Cloister): `2.2m` (`bottomY = 2.2m` vs `y = 0.0m`).
  - Under Tier 3 (Watchtower Arches & Sky-Bridges): `2.4m` (`bottomY = 5.0m` vs Tier 2 `y = 2.6m`).

---

## 3. Exact Platform, Ramp & Launch Pad Data Tables

### 3.1 Platform Boxes (`{ id, tier, minX, maxX, minZ, maxZ, topY, bottomY, solidToGround }`)

| ID | Tier | minX | maxX | minZ | maxZ | topY | bottomY | Solid? | Role |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: | :--- |
| `courtyard_floor` | 1 | -17.4 | 17.4 | -17.4 | 17.4 | 0.0 | -1.0 | Yes | Base plaza floor |
| `throne_pier_nw` | 1 | -3.8 | -2.6 | -3.8 | -2.6 | 2.2 | 0.0 | Yes | Throne support pier (collidable) |
| `throne_pier_ne` | 1 | 2.6 | 3.8 | -3.8 | -2.6 | 2.2 | 0.0 | Yes | Throne support pier (collidable) |
| `throne_pier_sw` | 1 | -3.8 | -2.6 | 2.6 | 3.8 | 2.2 | 0.0 | Yes | Throne support pier (collidable) |
| `throne_pier_se` | 1 | 2.6 | 3.8 | 2.6 | 3.8 | 2.2 | 0.0 | Yes | Throne support pier (collidable) |
| `hedge_nw` | 1 | -9.0 | -6.0 | -9.0 | -6.0 | 1.1 | 0.0 | Yes | Jumpable garden juke island |
| `hedge_ne` | 1 | 6.0 | 9.0 | -9.0 | -6.0 | 1.1 | 0.0 | Yes | Jumpable garden juke island |
| `hedge_sw` | 1 | -9.0 | -6.0 | 6.0 | 9.0 | 1.1 | 0.0 | Yes | Jumpable garden juke island |
| `hedge_se` | 1 | 6.0 | 9.0 | 6.0 | 9.0 | 1.1 | 0.0 | Yes | Jumpable garden juke island |
| `crate_n_low` | 1 | -7.4 | -5.8 | -14.6 | -13.0 | 1.2 | 0.0 | Yes | Parkour step 1 → N Rampart |
| `crate_n_high` | 1 | -5.8 | -4.2 | -14.6 | -13.0 | 2.0 | 0.0 | Yes | Parkour step 2 → N Rampart |
| `crate_s_low` | 1 | 5.8 | 7.4 | 13.0 | 14.6 | 1.2 | 0.0 | Yes | Parkour step 1 → S Rampart |
| `crate_s_high` | 1 | 4.2 | 5.8 | 13.0 | 14.6 | 2.0 | 0.0 | Yes | Parkour step 2 → S Rampart |
| `crate_e_low` | 1 | 13.0 | 14.6 | -7.4 | -5.8 | 1.2 | 0.0 | Yes | Parkour step 1 → E Rampart |
| `crate_e_high` | 1 | 13.0 | 14.6 | -5.8 | -4.2 | 2.0 | 0.0 | Yes | Parkour step 2 → E Rampart |
| `crate_w_low` | 1 | -14.6 | -13.0 | 5.8 | 7.4 | 1.2 | 0.0 | Yes | Parkour step 1 → W Rampart |
| `crate_w_high` | 1 | -14.6 | -13.0 | 4.2 | 5.8 | 2.0 | 0.0 | Yes | Parkour step 2 → W Rampart |
| `throne_dais` | 2 | -3.8 | 3.8 | -3.8 | 3.8 | 2.6 | 2.2 | No | Central Throne (Crown spawn at `0, 2.6, 0`) |
| `rampart_n` | 2 | -17.4 | 17.4 | -17.4 | -14.6 | 2.6 | 2.2 | No | North perimeter walkway (`2.8m` wide) |
| `rampart_s` | 2 | -17.4 | 17.4 | 14.6 | 17.4 | 2.6 | 2.2 | No | South perimeter walkway (`2.8m` wide) |
| `rampart_e` | 2 | 14.6 | 17.4 | -14.6 | 14.6 | 2.6 | 2.2 | No | East perimeter walkway (`2.8m` wide) |
| `rampart_w` | 2 | -17.4 | -14.6 | -14.6 | 14.6 | 2.6 | 2.2 | No | West perimeter walkway (`2.8m` wide) |
| `landing_ne` | 2 | 1.4 | 3.4 | -14.6 | -12.2 | 2.6 | 2.2 | No | Top turn landing for NE Outer Ramp |
| `landing_sw` | 2 | -3.4 | -1.4 | 12.2 | 14.6 | 2.6 | 2.2 | No | Top turn landing for SW Outer Ramp |
| `landing_es` | 2 | 12.2 | 14.6 | 1.4 | 3.4 | 2.6 | 2.2 | No | Top turn landing for ES Outer Ramp |
| `landing_wn` | 2 | -14.6 | -12.2 | -3.4 | -1.4 | 2.6 | 2.2 | No | Top turn landing for WN Outer Ramp |
| `tower_nw` | 3 | -17.4 | -12.4 | -17.4 | -12.4 | 5.4 | 5.0 | No | NW Watchtower rooftop (`5m × 5m`) |
| `tower_ne` | 3 | 12.4 | 17.4 | -17.4 | -12.4 | 5.4 | 5.0 | No | NE Watchtower rooftop (`5m × 5m`) |
| `tower_sw` | 3 | -17.4 | -12.4 | 12.4 | 17.4 | 5.4 | 5.0 | No | SW Watchtower rooftop (`5m × 5m`) |
| `tower_se` | 3 | 12.4 | 17.4 | 12.4 | 17.4 | 5.4 | 5.0 | No | SE Watchtower rooftop (`5m × 5m`) |
| `skybridge_n` | 3 | -12.4 | 12.4 | -14.8 | -12.4 | 5.4 | 5.0 | No | North Sky-Bridge (`NW ↔ NE`, `2.4m` wide) |
| `skybridge_s` | 3 | -12.4 | 12.4 | 12.4 | 14.8 | 5.4 | 5.0 | No | South Sky-Bridge (`SW ↔ SE`, `2.4m` wide) |

> **Outer World Boundary:** Solid crenellated castle walls at `|x| ∈ [17.4, 18.0]` and `|z| ∈ [17.4, 18.0]`, height `y = 0.0..6.4m` at towers and `y = 0.0..3.6m` along ramparts, preventing out-of-bounds falls while keeping all inward-facing edges open for drop-offs.

### 3.2 Ramp Definitions (`{ id, minX, maxX, minZ, maxZ, axis, startCoord, endCoord, startY, endY, thickness }`)

| ID | minX | maxX | minZ | maxZ | Axis | startCoord (0m) | endCoord (2.6m) | startY | endY | Thickness | Connects |
| :--- | ---: | ---: | ---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `ramp_throne_n` | -1.6 | 1.6 | -8.6 | -3.8 | `z` | -8.6 | -3.8 | 0.0 | 2.6 | 0.4 | Courtyard ↔ Throne (N) |
| `ramp_throne_s` | -1.6 | 1.6 | 3.8 | 8.6 | `z` | 8.6 | 3.8 | 0.0 | 2.6 | 0.4 | Courtyard ↔ Throne (S) |
| `ramp_throne_e` | 3.8 | 8.6 | -1.6 | 1.6 | `x` | 8.6 | 3.8 | 0.0 | 2.6 | 0.4 | Courtyard ↔ Throne (E) |
| `ramp_throne_w` | -8.6 | -3.8 | -1.6 | 1.6 | `x` | -8.6 | -3.8 | 0.0 | 2.6 | 0.4 | Courtyard ↔ Throne (W) |
| `ramp_outer_ne` | 3.4 | 8.6 | -14.6 | -12.2 | `x` | 8.6 | 3.4 | 0.0 | 2.6 | 0.4 | Courtyard ↔ `landing_ne` → N Rampart |
| `ramp_outer_sw` | -8.6 | -3.4 | 12.2 | 14.6 | `x` | -8.6 | -3.4 | 0.0 | 2.6 | 0.4 | Courtyard ↔ `landing_sw` → S Rampart |
| `ramp_outer_es` | 12.2 | 14.6 | 3.4 | 8.6 | `z` | 8.6 | 3.4 | 0.0 | 2.6 | 0.4 | Courtyard ↔ `landing_es` → E Rampart |
| `ramp_outer_wn` | -14.6 | -12.2 | -8.6 | -3.4 | `z` | -8.6 | -3.4 | 0.0 | 2.6 | 0.4 | Courtyard ↔ `landing_wn` → W Rampart |

### 3.3 Launch Pads (4 Corner Trampolines + 2 High-Tier Rampart Bounce Pads)

All 6 launch pads sit under **100% open sky** (verified zero overhead geometry).

| ID | Tier | Center `(x, y, z)` | Radius | Apex Height (`+Δy`) | Optional Horizontal Nudge `(vx, vz)` | Primary Landing Targets |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `tramp_nw` | 1 | `(-11.0, 0.0, -11.0)` | `1.1m` | `+6.2m` (`y=6.2m`) | `(-2.8, -2.8) m/s` | `tower_nw` (`5.4m`), `rampart_n/w` (`2.6m`) |
| `tramp_ne` | 1 | `( 11.0, 0.0, -11.0)` | `1.1m` | `+6.2m` (`y=6.2m`) | `(+2.8, -2.8) m/s` | `tower_ne` (`5.4m`), `rampart_n/e` (`2.6m`) |
| `tramp_sw` | 1 | `(-11.0, 0.0,  11.0)` | `1.1m` | `+6.2m` (`y=6.2m`) | `(-2.8, +2.8) m/s` | `tower_sw` (`5.4m`), `rampart_s/w` (`2.6m`) |
| `tramp_se` | 1 | `( 11.0, 0.0,  11.0)` | `1.1m` | `+6.2m` (`y=6.2m`) | `(+2.8, +2.8) m/s` | `tower_se` (`5.4m`), `rampart_s/e` (`2.6m`) |
| `bounce_e` | 2 | `( 16.0, 2.6,   0.0)` | `1.1m` | `+4.0m` (`y=6.6m`) | `( 0.0,  0.0) m/s` (preserves sprint dir) | `tower_ne/se` (`5.4m`) or inward dive to `throne_dais` |
| `bounce_w` | 2 | `(-16.0, 2.6,   0.0)` | `1.1m` | `+4.0m` (`y=6.6m`) | `( 0.0,  0.0) m/s` (preserves sprint dir) | `tower_nw/sw` (`5.4m`) or inward dive to `throne_dais` |

> **Velocity Formula:** `vy = Math.sqrt(2 * GRAVITY * apexDeltaY)` so launch arcs remain exact regardless of physics gravity tuning.

---

## 4. Critical Path, Escape Loops & Flow Analysis

### 4.1 Critical Path (Opening 10 Seconds — The Crown Rush)
1. **Spawn Ring:** Players/bots spawn equidistantly along the Tier 1 cardinal avenues (`(0, 0, ±11.5)` and `(±11.5, 0, 0)`), facing straight toward the Golden Crown gleaming atop the Central Throne Dais `(0, 2.6, 0)`.
2. **Convergence:** All 4 Wide Throne Ramps (`3.2m` wide) funnel players onto the Dais.
3. **Immediate Breakout:** The moment a player grabs the Crown, they have **5 instant exits**: 4 cardinal ramps down, OR a corner drop directly into the **Vaulted Underpass** (`y = 0.0m`) to break line-of-sight.

### 4.2 Signature Escape Loops (Optional Paths)
- **Loop A — The Perimeter Marathon (Tier 2 360° Ring):** Sprint continuously along `rampart_n → rampart_e → rampart_s → rampart_w` (`y = 2.6m`), ducking through the 4 Watchtower arches (`2.4m` clearance) and dropping into the Courtyard whenever cut off.
- **Loop B — The Sky-Bridge Circuit (Tier 3 Vertical Loop):** Launch via `tramp_nw` → `tower_nw` → sprint across `skybridge_n` → `tower_ne` → drop onto `rampart_e` → hit `bounce_e` with South momentum → `tower_se` → `skybridge_s` → `tower_sw`.
- **Loop C — The Underpass Juke (Tier 1 Sightline Breaker):** Bait chasers onto the Throne, dive under the `5.2m`-wide cross-archway (`0, 0, 0`), weave around a `hedge` island (`y = 1.1m`), and parkour-vault up a **Crate Stack** (`1.2m → 2.0m → 2.6m`) onto the Rampart while chasers run the long way around the Outer Ramp.
- **Loop D — The Sky-Dive Steal:** Wait on `skybridge_n` (`y = 5.4m`), track the Crown holder underneath, and drop straight onto the Throne Dais or Outer Ramp to intercept.

### 4.3 Sightlines & Leading Elements
- **Golden Crown Beacon:** Vertical sunlight shaft + golden pedestal glow at `(0, 2.6, 0)`, visible from every Watchtower, Sky-Bridge, and Courtyard avenue.
- **Color-Coded Vertical Wayfinding:**
  - **Ramps:** Warm sandstone steps with terracotta side-trim.
  - **Parkour Crates:** Bright painted timber with white chalk handprints/arrows pointing up to the Rampart.
  - **Launch Pads:** Glowing cyan-gold concentric spring rings with rising air-vortex particles so players spot escape launches from `25m` away.

---

## 5. Encounter Zones & Pacing Chart

### 5.1 Key Encounter Zones
| Zone | Position | Tier | Encounter Type | Tactical Risk / Reward |
| :--- | :--- | :---: | :--- | :--- |
| **The Golden Throne** | `(0, 2.6, 0)` | 2 | Opening scramble & mid-match intercept hub | Exposed on 4 sides, but instant drop into Underpass |
| **Vaulted Underpass** | `(0, 0.0, 0)` | 1 | Blind-corner juke & 4-way fake-out | Breaks pursuer camera lock; risky if flanked from 2 exits |
| **Hedge Quadrants** | `(±7.5, 0..1.1, ±7.5)` | 1 | Tight-radius tag juking & vaulting | Vaulting over `1.1m` hedge beats ground-only chasers |
| **Rampart Corners** | `(±16.0, 2.6, ±16.0)` | 2 | High-speed cornering under Watchtower arches | Choke point if pinched; escape by dropping inward or hitting `[B]` |
| **Sky-Bridges** | `(0, 5.4, ±13.6)` | 3 | High-altitude cat-and-mouse standoff | `2.4m` narrow deck; jump off either side at any time to dodge |

### 5.2 Match Pacing Curve (`120s` Crown Match)
```text
Intensity
  10 |   /\                         /\           /\   /\
   8 |  /  \       /\      /\      /  \    /\   /  \_/  \
   6 | /    \_____/  \____/  \____/    \__/  \_/         \
   4 |/               (Tier 3     (Underpass              |
   2 |                 reset)      jukes)                 |
   0 +----+---------+---------+---------+---------+-------+--> Time
     0s  10s       35s       60s       90s      110s    120s
     ^Crown Rush   ^Tier 2/3  ^Crown    ^Multi-   ^Final
                   Chase Loop Steal     Tier Pin  Sprint
```

---

## 6. Environmental Storytelling & Audio Cues

### 6.1 Environmental Storytelling Beats
- **Royal Courtyard Heraldry:** Tattered gold-and-crimson banners hanging from the 4 Watchtowers and Sky-Bridges sway in the wind, signaling elevation and open drop edges.
- **Parkour Lived-In Details:** Stacked wooden supply crates with scuffs and chalk marks along the rampart walls visually teach the `1.2m → 2.0m → 2.6m` climb without a single HUD tooltip.
- **Weathered Throne Archway:** Sunbeams slant through the open courtyard onto the central pedestal, contrasting with the cool, shadowed stone vault underneath.

### 6.2 Dynamic Audio Cues
- **Tier Elevation Ambience:** Subtle airy wind layer fades in smoothly when `player.y >= 4.8m` (Tier 3), dropping to warm courtyard reverb at `y < 2.0m` and tight stone echo inside the Underpass (`|x| < 3.5 && |z| < 3.5 && y < 2.0`).
- **Crown Holder Layer:** Upbeat percussive chase stinger + subtle golden shimmer loop attached to the Crown holder.
- **Launch Pad SFX:** Crisp spring-coil + upward whoosh (`tramp_*` pitched slightly lower/heavier than `bounce_*` to distinguish Tier 1 vs Tier 2 launches).

---

## 7. AI Navigation Waypoint Graph (Zero-Stuck 3-Tier Bot Routing)

To guarantee bots climb ramps, take trampolines, chase onto Sky-Bridges, and drop down cleanly without getting stuck on edges:
- **Node Arrival Radius:** `1.2m` horizontal, `0.9m` vertical.
- **Stuck Watchdog:** If a bot's horizontal displacement is `< 0.3m` for `0.6s`, jump once; if still stuck at `1.2s`, re-path to the nearest `Tier 1` node via drop-off.
- **Edge Types:** `walk` (flat), `ramp` (follow ramp centerline), `bounce` (step onto pad center, steer toward target node mid-air), `drop` (walk off ledge toward lower node).

### 7.1 Waypoint Nodes (`{ id, x, y, z, tier }`)

| ID | `x` | `y` | `z` | Tier | Location |
| :--- | ---: | ---: | ---: | :---: | :--- |
| `T1_UNDER_C` | 0.0 | 0.0 | 0.0 | 1 | Central Underpass Hub |
| `T1_RAMP_N_BOT` | 0.0 | 0.0 | -9.5 | 1 | Foot of North Throne Ramp |
| `T1_RAMP_S_BOT` | 0.0 | 0.0 | 9.5 | 1 | Foot of South Throne Ramp |
| `T1_RAMP_E_BOT` | 9.5 | 0.0 | 0.0 | 1 | Foot of East Throne Ramp |
| `T1_RAMP_W_BOT` | -9.5 | 0.0 | 0.0 | 1 | Foot of West Throne Ramp |
| `T1_OUT_NE_BOT` | 9.5 | 0.0 | -13.4 | 1 | Foot of NE Outer Ramp |
| `T1_OUT_SW_BOT` | -9.5 | 0.0 | 13.4 | 1 | Foot of SW Outer Ramp |
| `T1_OUT_ES_BOT` | 13.4 | 0.0 | 9.5 | 1 | Foot of ES Outer Ramp |
| `T1_OUT_WN_BOT` | -13.4 | 0.0 | -9.5 | 1 | Foot of WN Outer Ramp |
| `T1_TRAMP_NW` | -11.0 | 0.0 | -11.0 | 1 | NW Courtyard Trampoline |
| `T1_TRAMP_NE` | 11.0 | 0.0 | -11.0 | 1 | NE Courtyard Trampoline |
| `T1_TRAMP_SW` | -11.0 | 0.0 | 11.0 | 1 | SW Courtyard Trampoline |
| `T1_TRAMP_SE` | 11.0 | 0.0 | 11.0 | 1 | SE Courtyard Trampoline |
| `T2_THRONE_C` | 0.0 | 2.6 | 0.0 | 2 | Central Throne Crown Pedestal |
| `T2_LAND_NE` | 2.4 | 2.6 | -13.4 | 2 | Top of NE Outer Ramp |
| `T2_LAND_SW` | -2.4 | 2.6 | 13.4 | 2 | Top of SW Outer Ramp |
| `T2_LAND_ES` | 13.4 | 2.6 | 2.4 | 2 | Top of ES Outer Ramp |
| `T2_LAND_WN` | -13.4 | 2.6 | -2.4 | 2 | Top of WN Outer Ramp |
| `T2_RAMPART_N` | 2.4 | 2.6 | -16.0 | 2 | North Rampart Mid |
| `T2_RAMPART_S` | -2.4 | 2.6 | 16.0 | 2 | South Rampart Mid |
| `T2_RAMPART_E` | 16.0 | 2.6 | 2.4 | 2 | East Rampart Mid |
| `T2_RAMPART_W` | -16.0 | 2.6 | -2.4 | 2 | West Rampart Mid |
| `T2_BOUNCE_E` | 16.0 | 2.6 | 0.0 | 2 | East Rampart Bounce Pad |
| `T2_BOUNCE_W` | -16.0 | 2.6 | 0.0 | 2 | West Rampart Bounce Pad |
| `T2_CORNER_NW` | -16.0 | 2.6 | -16.0 | 2 | NW Rampart Under-Tower Corner |
| `T2_CORNER_NE` | 16.0 | 2.6 | -16.0 | 2 | NE Rampart Under-Tower Corner |
| `T2_CORNER_SW` | -16.0 | 2.6 | 16.0 | 2 | SW Rampart Under-Tower Corner |
| `T2_CORNER_SE` | 16.0 | 2.6 | 16.0 | 2 | SE Rampart Under-Tower Corner |
| `T3_TOWER_NW` | -14.9 | 5.4 | -14.9 | 3 | NW Watchtower Rooftop |
| `T3_TOWER_NE` | 14.9 | 5.4 | -14.9 | 3 | NE Watchtower Rooftop |
| `T3_TOWER_SW` | -14.9 | 5.4 | 14.9 | 3 | SW Watchtower Rooftop |
| `T3_TOWER_SE` | 14.9 | 5.4 | 14.9 | 3 | SE Watchtower Rooftop |
| `T3_BRIDGE_N` | 0.0 | 5.4 | -13.6 | 3 | North Sky-Bridge Midpoint |
| `T3_BRIDGE_S` | 0.0 | 5.4 | 13.6 | 3 | South Sky-Bridge Midpoint |

### 7.2 Directed Navigation Edges (`from → to [type]`)

- **Tier 1 Courtyard & Underpass Ring (bidirectional `walk`):**
  - `T1_UNDER_C ↔ T1_RAMP_N_BOT`, `T1_RAMP_S_BOT`, `T1_RAMP_E_BOT`, `T1_RAMP_W_BOT`
  - `T1_RAMP_N_BOT ↔ T1_OUT_NE_BOT`, `T1_TRAMP_NW`
  - `T1_RAMP_S_BOT ↔ T1_OUT_SW_BOT`, `T1_TRAMP_SE`
  - `T1_RAMP_E_BOT ↔ T1_OUT_ES_BOT`, `T1_TRAMP_NE`
  - `T1_RAMP_W_BOT ↔ T1_OUT_WN_BOT`, `T1_TRAMP_SW`
  - `T1_OUT_NE_BOT ↔ T1_TRAMP_NE`, `T1_OUT_SW_BOT ↔ T1_TRAMP_SW`, `T1_OUT_ES_BOT ↔ T1_TRAMP_SE`, `T1_OUT_WN_BOT ↔ T1_TRAMP_NW`
- **Tier 1 ↔ Tier 2 Ramps (bidirectional `ramp`):**
  - `T1_RAMP_N_BOT ↔ T2_THRONE_C`, `T1_RAMP_S_BOT ↔ T2_THRONE_C`, `T1_RAMP_E_BOT ↔ T2_THRONE_C`, `T1_RAMP_W_BOT ↔ T2_THRONE_C`
  - `T1_OUT_NE_BOT ↔ T2_LAND_NE`, `T1_OUT_SW_BOT ↔ T2_LAND_SW`, `T1_OUT_ES_BOT ↔ T2_LAND_ES`, `T1_OUT_WN_BOT ↔ T2_LAND_WN`
- **Tier 2 Rampart Ring (bidirectional `walk`):**
  - `T2_LAND_NE ↔ T2_RAMPART_N`, `T2_LAND_SW ↔ T2_RAMPART_S`, `T2_LAND_ES ↔ T2_RAMPART_E`, `T2_LAND_WN ↔ T2_RAMPART_W`
  - `T2_CORNER_NW ↔ T2_RAMPART_N ↔ T2_CORNER_NE ↔ T2_BOUNCE_E ↔ T2_RAMPART_E ↔ T2_CORNER_SE ↔ T2_RAMPART_S ↔ T2_CORNER_SW ↔ T2_RAMPART_W ↔ T2_BOUNCE_W ↔ T2_CORNER_NW`
- **Tier 1 → Tier 3 Trampolines (one-way `bounce`):**
  - `T1_TRAMP_NW → T3_TOWER_NW`, `T1_TRAMP_NE → T3_TOWER_NE`, `T1_TRAMP_SW → T3_TOWER_SW`, `T1_TRAMP_SE → T3_TOWER_SE`
- **Tier 2 → Tier 3 Rampart Bounce Pads (one-way `bounce`):**
  - `T2_BOUNCE_E → T3_TOWER_NE`, `T2_BOUNCE_E → T3_TOWER_SE`, `T2_BOUNCE_E → T2_THRONE_C`
  - `T2_BOUNCE_W → T3_TOWER_NW`, `T2_BOUNCE_W → T3_TOWER_SW`, `T2_BOUNCE_W → T2_THRONE_C`
- **Tier 3 Sky-Bridges (bidirectional `walk`):**
  - `T3_TOWER_NW ↔ T3_BRIDGE_N ↔ T3_TOWER_NE`
  - `T3_TOWER_SW ↔ T3_BRIDGE_S ↔ T3_TOWER_SE`
- **Fast Drop-Offs (one-way `drop`):**
  - `T3_TOWER_NW → T2_CORNER_NW`, `T3_TOWER_NE → T2_CORNER_NE`, `T3_TOWER_SW → T2_CORNER_SW`, `T3_TOWER_SE → T2_CORNER_SE`
  - `T3_BRIDGE_N → T2_RAMPART_N`, `T3_BRIDGE_N → T1_RAMP_N_BOT`
  - `T3_BRIDGE_S → T2_RAMPART_S`, `T3_BRIDGE_S → T1_RAMP_S_BOT`
  - `T2_THRONE_C → T1_UNDER_C` (drop off diagonal corner into underpass)
  - `T2_RAMPART_N → T1_RAMP_N_BOT`, `T2_RAMPART_S → T1_RAMP_S_BOT`, `T2_RAMPART_E → T1_RAMP_E_BOT`, `T2_RAMPART_W → T1_RAMP_W_BOT`
