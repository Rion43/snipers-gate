# Sniper's Gate — Map-Level Systems & Balance Audit

**Role:** Systems Designer (`team-level` pass)
**Scope Inspected:**
- `src/game/mapData.ts`
- `src/game/RunnerController.tsx`
- `src/game/TacticalItems.tsx`
- `src/game/SniperAI.tsx`

---

## 1. Executive Summary & Critical Defects

Four structural/mathematical defects currently skew map balance across **Classic**, **Toy Room**, **Kitchen**, **Pool Party**, and **Candy Land**:

1. **Pool & Candy Cover Collision Mismatch (`mapData.ts:190`)**: `getObstacleAABBs()` falls back to `MAP_COVERS` (Classic 52m arena) for `'pool'` and `'candy'`, while `getMapBounds()` and `getMapWaypoints()` map both to `KITCHEN_BOUNDS` (28m arena) and `KITCHEN_WAYPOINTS`. AI Runners on Pool/Candy collide against Classic obstacles.
2. **Broken Medkit Placement & Frame-Rate-Dependent Channeling (`mapData.ts:62,75`, `TacticalItems.tsx:59-61`)**:
   - On `toyroom`, `medkitPos = [0, 0.5, 10]` is embedded inside the north (Sniper-facing) edge of `toy-books` (`x ∈ [-3.5, 1.1], z ∈ [9.9, 13.1]`).
   - On `kitchen`/`pool`/`candy`, `medkitPos = [0, 0.5, 8]` sits `0.6m` *north* of `kit-fruit-m` (`z ∈ [8.6, 12.4]`) with zero cover.
   - On `classic`, `medkitPos = [0, 0.5, 2]` sits `1.35m` south of `mid-med-cover`, outside its `0.89m` crouch shadow.
   - Channeling checks `moved < 0.08` per frame (not per second): at 144 FPS this allows `11.5 m/s` movement while healing; at 15 FPS a slight jitter cancels the channel.
3. **Sniper AI Narrow-Map Patrol Waste & Decoy Stunlock (`SniperAI.tsx:51-58, 123`)**:
   - Patrol sweep `Math.sin(t * 0.55) * 18` exceeds `±12.8m` on 28m-wide maps (`toyroom`, `kitchen`, `pool`, `candy`), wasting **49.6%** of patrol time aiming at out-of-bounds walls.
   - `if (latestDecoy)` locks Sniper AI onto any active decoy for its entire lifetime with `lockTimerRef = 0`, granting runners free uncontested passage across open killzones.
4. **Wounded Death Spiral & Candy Trampoline Over-Launch (`RunnerController.tsx:51-58, 223-230`)**:
   - Wounded state (`hp === 1`) stacks `×0.55` base speed with `sprintMult = 1.0`, cutting top speed by **-64.5%** (`7.88 -> 2.80 m/s`), making `8m–14m` cover gaps unsurvivable even during a `2.3s` bolt cycle.
   - Candy Land trampolines (`v_y = 12.2, Δv_z = -3.5`) produce `2.49s` airtime (`7.59m` peak, `28.3m` forward vault while sprinting), simultaneously making runners clay pigeons (> `2.3s` bolt cycle) and letting them skip the entire Zone 4 killzone if unshot.

---

## 2. Core Mathematical Models (Mandatory Formula Specifications)

### 2.1 Runner Effective Movement Speed

**Named Expression:**
```text
V_eff = min(V_cap, V_stance * K_pace * M_wound * M_sprint * M_sugar)
```

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| `V_stance` | float | `{2.2, 4.1, 6.2}` (m/s) | Raw stance speed (`prone = 2.2`, `crouch = 4.1`, `stand = 6.2`) |
| `K_pace` | float | `0.75–1.00` (current `0.82`) | Global tactical pacing scalar |
| `M_wound` | float | `0.55–1.00` (current `0.55` if `hp=1`, rec `0.72`) | Wounded speed multiplier (`1.0` when `hp=2`) |
| `M_sprint` | float | `{1.0, 1.55}` | Sprint multiplier (`1.55` only if `stance='stand'` and `hp=2`; else `1.0`) |
| `M_sugar` | float | `{1.0, 1.75}` (rec `{1.0, 1.40}`) | Chaos Sugar Rush speed multiplier |
| `V_cap` | float | `10.5–12.0` (rec `11.0` m/s; current unbounded) | Hard horizontal velocity ceiling |
| `V_eff` | float | `0.99–11.00` m/s (current `0.99–13.79` m/s) | Final horizontal movement speed limit |

**Output Range:**
- **Current (unclamped):** Min `0.992 m/s` (wounded prone, no sugar), Max `13.790 m/s` (healthy sprint + Sugar Rush). **Flag:** `13.79 m/s` crosses a 15m final killzone in `1.09s`, breaking sniper tracking and cover-gap pacing.
- **Recommended (clamped to `V_cap = 11.0 m/s`, `M_wound = 0.72`, `M_sugar = 1.40`):** Min `1.299 m/s` (wounded prone), Max `11.000 m/s` (healthy sprint + Sugar Rush, clamped from `11.032`).

**Worked Examples:**
- *Healthy Sprint (current & rec):* `6.2 * 0.82 * 1.0 * 1.55 * 1.0 = 7.880 m/s`
- *Wounded Stand (current):* `6.2 * 0.82 * 0.55 * 1.0 * 1.0 = 2.796 m/s` (`-64.5%` vs sprint)
- *Wounded Stand (recommended):* `6.2 * 0.82 * 0.72 * 1.0 * 1.0 = 3.660 m/s` (`-53.6%` vs sprint; covers `8.42m` in a `2.3s` bolt window)

---

### 2.2 Elevation-Angle Cover Shadow Depth

Because the Sniper Tower sits elevated at `H_s = 14.7m–15.7m`, cover effectiveness depends on horizontal distance from the tower (`D_c`), cover height (`H_c`), and runner raycast target height (`H_r` from `SniperAI.tsx:72`).

**Named Expression:**
```text
d_shadow = max(0, D_c * (H_c - H_r) / max(0.5, H_s - H_c))
```

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| `D_c` | float | `5.0–100.0` m | Horizontal Z-distance from sniper muzzle (`Z_s`) to cover south face (`Z_c`) |
| `H_c` | float | `0.60–3.60` m | Top height of cover block (`position.y + size.y / 2`) |
| `H_r` | float | `{0.35, 0.95, 1.35}` m | Runner aim/exposure height (`prone=0.35`, `crouch=0.95`, `stand=1.35`) |
| `H_s` | float | `14.7–15.7` m | Sniper muzzle height (`sniperTowerPos.y - 0.1`) |
| `d_shadow` | float | `0.0–25.0` m (clamped ≥ 0) | Safe concealment depth behind the cover's south face |

**Output Range:**
- **Clamped at `0.0 m`** when `H_c <= H_r` (cover shorter than runner posture provides zero protection).
- Denominator guarded by `max(0.5, H_s - H_c)` to prevent division by zero if an elevated structure approaches tower height.
- Max over current maps: `~23.2 m` (`kit-cereal-l`, `H_c=3.6, D_c=81.5, H_r=0.35`).

**Worked Examples (Revealing Live Map Bugs):**
1. *Classic `final-low-l` (`z=-35, D_c=9.4m, H_c=0.90m, H_s=15.7m`) while Crouching (`H_r=0.95m`):*
   `d_shadow = max(0, 9.4 * (0.90 - 0.95) / 14.8) = 0.00 m` -> **EXPOSED!** AI waypoints (`CORRIDOR_WAYPOINTS` L375, L407) pause in `crouchZone` `1.4m` behind this barrier and get shot through "cover".
   *Fix:* Raise `final-low-l/r` height from `0.90m` to `1.15m` -> crouch `d_shadow = 0.13m` (tight), or `1.25m` -> crouch `d_shadow = 0.20m`, prone `d_shadow = 0.59m`.
2. *Classic `mid-med-cover` (`z=0.2, D_c=44.6m, H_c=1.24m, H_s=15.7m`) at Medkit (`z=2.0`, `1.35m` behind south face):*
   - Crouch (`H_r=0.95m`): `d_shadow = 44.6 * 0.29 / 14.46 = 0.89 m` (< `1.35m` -> **EXPOSED while crouching on pad!**).
   - Prone (`H_r=0.35m`): `d_shadow = 44.6 * 0.89 / 14.46 = 2.75 m` (Safe).
   - *Fix:* Raise `mid-med-cover` height to `1.40m` (crouch `d_shadow = 1.40m`) AND shift `medkitPos` to `[0, 0.5, 1.4]` (`0.75m` behind cover).

---

### 2.3 Cover Gap Crossing Time vs. Sniper Cadence

**Named Expression:**
```text
T_cross = D_gap / V_eff
N_shots = floor(max(0, T_cross - T_first) / T_bolt) + (1 if T_cross >= T_first else 0)
```

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| `D_gap` | float | `4.0–25.0` m | Exposed distance between cover shadows |
| `V_eff` | float | `0.99–11.0` m/s | Runner effective speed (from §2.1) |
| `T_first` | float | `0.85` s (ready) or `2.30` s (baited bolt window) | Time until Sniper's next available shot |
| `T_bolt` | float | `2.0–2.8` s (current AI `2.30` s) | Bolt-action cycle cooldown |
| `T_cross` | float | `0.36–25.2` s | Total exposure time in gap |
| `N_shots` | int | `0–11` shots | Expected Sniper shots endured during crossing |

**Output Range:**
- Clamped at `N_shots >= 0`. Division by zero avoided since `V_eff >= 0.99 m/s` while moving (`V_eff = 0` means stationary, `T_cross = ∞`).
- **Safe Dash Thresholds (0 shots taken):**
  - Against Ready Sniper (`T_first = 0.85s`): Healthy Sprint `<= 6.70 m`; Wounded (current `2.80 m/s`) `<= 2.38 m`; Wounded (rec `3.66 m/s`) `<= 3.11 m`.
  - Against Baited Bolt Window (`T_first = 2.30s`): Healthy Sprint `<= 18.12 m`; Wounded (current) `<= 6.43 m`; Wounded (rec) `<= 8.42 m`.

**Worked Example (Classic Final Killzone, `z = -35` to `z = -46`, `D_gap = 11.0 m`):**
- *Healthy Sprint vs Ready Sniper:* `T_cross = 11.0 / 7.88 = 1.40 s` -> takes `1` shot at `0.85s` (`6.70m` crossed, `4.30m` left). If body-shot, runner becomes wounded (`2.80 m/s`), needing `4.30 / 2.80 = 1.54 s < 2.30 s` -> **escapes with 0.76s margin** (unless 22% standing headshot kills instantly).
- *Already-Wounded Runner (current `2.80 m/s`) vs Baited Bolt Window:* `T_cross = 11.0 / 2.80 = 3.93 s` -> takes `1` shot at `2.30s` -> **0% survival without Smoke/Decoy**.

---

### 2.4 Candy Land Trampoline Ballistics

**Named Expression:**
```text
t_air = (2 * v_y) / g
h_max = (v_y ^ 2) / (2 * g)
d_z   = clamp(v_z_in - dV_z, -V_z_max, -V_z_min) * t_air
```

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| `v_y` | float | `6.0–13.0` m/s (current `12.2`, rec `8.2`) | Upward launch velocity |
| `g` | float | `9.81` m/s² | Rapier world gravity |
| `v_z_in` | float | `-13.8 to +7.9` m/s | Runner incoming Z velocity (`-Z` = toward Safe Gate) |
| `dV_z` | float | `2.0–4.0` m/s (current `3.5`, rec `2.5`) | Forward launch boost toward Safe Gate |
| `V_z_min, V_z_max` | float | rec `7.5, 11.5` m/s (current unclamped) | Clamped horizontal launch speed bounds |
| `t_air` | float | `1.22–2.65` s (current `2.49` s, rec `1.67` s) | Total airborne hang time |
| `h_max` | float | `1.83–8.61` m (current `7.59` m, rec `3.43` m) | Peak jump apex |
| `d_z` | float | `-43.0 to 0` m (rec `-19.2 to -12.5` m) | Net northward displacement |

**Output Range & Risk Flag:**
- **Current (unclamped):** `t_air = 2.49 s` (> `2.30 s` bolt cooldown -> Sniper can shoot runner **twice** mid-air!). With sprint (`v_z_in = -7.88`), `d_z = -28.3 m` (from `T2` at `z = -14`, lands at `z = -42.3`, skipping Zone 3 & Zone 4!). With Sugar Rush (`-13.79`), `d_z = -43.0 m` (slams into north wall).
- **Recommended (`v_y = 8.2, dV_z = 2.5`, clamped `v_z ∈ [-11.5, -7.5]`, `0.6s` cooldown):** `t_air = 1.67 s` (< `2.30s` bolt cooldown -> at most 1 shot risk), `h_max = 3.43 m` (clears 2.9m cover cleanly), `d_z ∈ [-19.2 m, -12.5 m]` (vaults 1 cover gap without skipping the finale).

---

### 2.5 Pool Party Pushing Fountain Acceleration

**Named Expression:**
```text
a_push(r) = a_max * max(0, 1 - r / R_f)
```
*(Directed radially outward from fountain center; if `r < 0.15 m`, push toward `x = 0` to prevent center-line sign-flip jitter.)*

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| `r` | float | `0.0–2.8` m | Horizontal distance from fountain center `(-5.5, -20)` or `(5.5, -24)` |
| `R_f` | float | `2.5–3.2` m (current `2.8` m) | Fountain influence radius |
| `a_max` | float | `14.0–26.0` m/s² (current `14.0` flat, rec `22.0` radial) | Peak outward acceleration at jet core |
| `a_push` | float | `0.0–22.0` m/s² | Applied horizontal acceleration during active geyser phase |

**Output Range:** Bounded `[0, a_max]`, continuous to `0` at `r = R_f` (no edge snap).
**Worked Example:** At `r = 1.0 m` with `R_f = 2.8 m`, `a_max = 22 m/s²`: `a_push = 22 * (1 - 1.0/2.8) = 14.14 m/s²`. Combined with a cyclic rhythm (`2.5s OFF -> 0.8s TELEGRAPH -> 2.2s ACTIVE`), runners can time a safe crossing or risk getting shoved into the center killzone (`x = 0`).

---

### 2.6 Medkit Channeling Continuity (Frame-Rate-Independent)

**Named Expression:**
```text
v_inst = ||P_t - P_{t-1}|| / max(dt, 0.001)
prog_next = (prog + dt / T_heal)  if (d_med <= R_med AND v_inst <= V_still)  else 0
```

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| `||P_t - P_{t-1}||` | float | `0.0–1.0` m | Frame-to-frame player displacement |
| `dt` | float | `0.001–0.05` s | Clamped frame delta |
| `v_inst` | float | `0.0–15.0` m/s | Instantaneous runner speed |
| `V_still` | float | `0.35–0.60` m/s (rec `0.45` m/s) | Max allowed micro-jitter speed while channeling |
| `R_med` | float | `2.0–2.6` m (current `2.6` m) | Medkit interaction radius |
| `T_heal` | float | `2.0–3.0` s (current `3.0` s, rec `2.4` s) | Full channel duration |
| `prog_next` | float | `0.0–1.0` | Clamped heal progress |

**Output Range:** Clamped `[0, 1]`. Eliminates the current frame-rate bug (`moved < 0.08` allowing `4.8 m/s` at 60 FPS and `11.5 m/s` at 144 FPS).

---

## 3. Map-by-Map Cover Gap & Hazard Audit

| Map | Playable Width | Longest Forced Gap | Healthy Sprint Time | Wounded Time (Cur / Rec) | Critical Map-Specific Findings |
|-----|---------------|--------------------|---------------------|--------------------------|-------------------------------|
| **Classic** | 47.2 m (`±23.6`) | Mid `mid-4` -> Gate: **21.5 m**; Final `final-low` -> Gate: **11.0 m** | 2.73 s / 1.40 s | 7.69 s / 5.87 s (mid); 3.93 s / 3.01 s (final) | `final-low-l/r` (`0.90m`) < crouch height (`0.95m`) -> AI bots die in `crouchZone`. `mid-med-cover` (`1.24m`) leaves Medkit at `z=2.0` outside crouch shadow (`0.89m`). |
| **Toy Room** | 25.6 m (`±12.8`) | Train track (`z=-9.5` to `-23.5`): **12.7–13.7 m**; Mid Zone 4: **18.3 m** | 1.61–1.74 s / 2.32 s | 4.54–4.90 s / 3.47–3.74 s | `medkitPos [0, 0.5, 10]` clips **inside** `toy-books` north edge! Sniper AI wastes 49.6% patrol time off-map. Train must act as moving cover (`6.5 m/s`, `11m` long) to bridge the `13.7m` track gap. |
| **Kitchen** | 25.6 m (`±12.8`) | Left `kit-plates-l` -> `kit-kettle-l`: **13.8 m**; Mid Zone 3-4: **45.5 m** (no static mid cover) | 1.75 s (left) | 4.94 s / 3.77 s | `medkitPos [0, 0.5, 8]` sits `0.6m` **north** (exposed) of `kit-fruit-m`! Steam Kettle (`[-6.5, -14]`) needs a `3.5s` LOS-blocking plume every `8.7s` to bridge the `13.8m` left gap. |
| **Pool Party** | 25.6 m (`±12.8`) | Inherits `KITCHEN_BOUNDS` & `KITCHEN_WAYPOINTS` | — | — | **BUG:** `getObstacleAABBs()` loads `MAP_COVERS` (Classic) instead of Pool covers! Fountains at `(-5.5, -20)` & `(5.5, -24)` lack cyclic telegraphing and jitter at `fx = 0`. |
| **Candy Land** | 25.6 m (`±12.8`) | Inherits `KITCHEN_BOUNDS` & `KITCHEN_WAYPOINTS` | — | — | **BUG:** `getObstacleAABBs()` loads `MAP_COVERS` (Classic) instead of Candy covers! Trampolines (`v_y=12.2`) cause `2.49s` hangtime & `-28.3m` overshoots. |

---

## 4. Interaction Matrices

### 4.1 Runner Stance × Cover Height × Sniper Threat

| Stance (`H_r`) | Prone Cover (`0.68–0.76m`) | Low Jersey / Ball (`0.90–1.10m`) | Crouch Cover (`1.24–1.44m`) | Full Cover (`1.90–3.60m`) | Headshot Risk (AI) | Thermal Scan Counter |
|----------------|----------------------------|----------------------------------|-----------------------------|---------------------------|--------------------|----------------------|
| **Stand (`1.35m`)** | Exposed (`0m`) | Exposed (`0m`) | Exposed at mid/close (`0–0.3m`) | Safe (`1.5–12m` shadow) | **22%** (1-shot kill) | Revealed |
| **Crouch (`0.95m`)** | Exposed (`0m`) | **BUG at `0.90m`** (`0m`); Safe if raised to `1.20m` | Safe (`0.8–2.2m` shadow) | Safe (`2.5–16m` shadow) | **0%** (body only) | Revealed |
| **Prone (`0.35m`)** | Safe (`1.0–1.3m` shadow) | Safe (`0.35–0.9m` shadow) | Safe (`2.4–4.2m` shadow) | Safe (`4.0–23m` shadow) | **0%** (body only) | **Immune** (intended counter) |

### 4.2 Tactical Items & Hazards × Systems Interaction

| Element | Runner Effect | Sniper AI Effect | Human Sniper Effect | Current Risk-Reward Grade |
|---------|---------------|------------------|---------------------|---------------------------|
| **Medkit** | Restores `hp: 1 -> 2` after `T_heal` | Can interrupt/kill if runner exposed | Rewards holding sightline on mid pad | **BROKEN** on Toyroom/Kitchen/Classic (exposed pads + FPS bug) |
| **Smoke** | Instant LOS blocker `4.5m` ahead | Raycast blocked (`isSmoke`) | Visual + laser occluded | **GOOD** — keep `R=3.6m`, `D=7.0s`; place 1 early-flank, 1 mid-late risk |
| **Decoy** | Thrown `13m` ahead | **EXPLOIT:** Permanent stunlock until expiry | Visual ping ring (`TacticalItems.tsx:180`) | **OVERPOWERED vs AI** — cap AI distraction at `2.6s` + 1 bait shot |
| **Breakable Cover** | Temporary LOS shield (`crateId`) | Raycast blocked until `broken=true` | Must spend shots/time to shatter | **UNVERIFIED HP** (in `gameStore.ts`) — standardize to `2` (light) / `3` (heavy) shots |
| **Candy Trampoline** | Launches `+Y, -Z` | Easy mid-air lock (`2.49s > 0.85s`) | Either trivial skeet shot or uncatchable skip | **SWINGY** — tune to `v_y=8.2`, clamped `v_z ∈ [-11.5, -7.5]` |
| **Pool Fountain** | Lateral push (`14 m/s²` flat) | Exposed if shoved to `x=0` | Predictable push zone | **WEAK vs SPRINT / JITTERY** — radial `22 m/s²` + `5.5s` geyser cycle |

---

## 5. Feedback Loop Analysis

1. **Wounded Death Spiral (Negative for Runner / Positive for Sniper — UNINTENTIONAL, NEEDS DAMPENING)**
   - *Loop:* Runner takes 1 body shot -> speed drops `-64.5%` (`7.88 -> 2.80 m/s`) -> cannot cross next `8–14m` gap inside `2.3s` bolt window -> forced to camp or die -> cannot safely reach exposed Medkit -> guaranteed elimination.
   - *Dampening:* Raise `M_wound` from `0.55` to `0.72` (`3.66 m/s`, crosses `8.4m` per bolt cycle), fix Medkit cover shadows, and lower `T_heal` from `3.0s` to `2.4s`.
2. **Decoy Stunlock Loop (Positive for Runner — UNINTENTIONAL EXPLOIT)**
   - *Loop:* Runner throws Decoy -> Sniper AI locks onto Decoy with `lockTimer = 0` for full lifetime -> Runner sprints uncontested through killzone -> grabs next pickup.
   - *Dampening:* Cap Sniper AI decoy attention at `2.6s` (fires 1 shot at decoy at `0.85s`, then marks decoy ID as "investigated" and ignores it).
3. **Breakable Cover Attrition Loop (Intentional Tension Loop — PRESERVE)**
   - *Loop:* Runner hides behind breakable cover -> Sniper spends `2` shots (`2.3s`) shattering it -> Runner hears/sees crack at 50% HP and must sprint during the bolt cycle -> prevents infinite camping while keeping Sniper ammo/time meaningful.
4. **Sugar Rush Snowball (Positive for Runner — NEEDS CAP)**
   - *Loop:* `1.75×` Sugar Rush (`13.79 m/s`) + Candy Trampoline (`-17.29 m/s` Z) -> skips entire map zones faster than Sniper lock-on (`0.85s`).
   - *Dampening:* Lower `M_sugar` to `1.40×` and enforce `V_cap = 11.0 m/s`.

---

## 6. Consolidated Tuning Guide

| Parameter | File / Location | Current | Recommended | Safe Range | Gameplay Impact |
|-----------|-----------------|---------|-------------|------------|-----------------|
| Wounded speed mult (`M_wound`) | `RunnerController.tsx:54` | `0.55` (`2.80 m/s`) | **`0.72`** (`3.66 m/s`) | `0.68–0.78` | Breaks death spiral; lets wounded runners cross `<=8.4m` gaps on a baited bolt cycle. |
| Sugar Rush mult (`M_sugar`) & `V_cap` | `RunnerController.tsx:55` | `1.75` (no cap) | **`1.40`**, cap **`11.0 m/s`** | `1.30–1.50` | Keeps turbo exciting without breaking sniper tracking or trampoline physics. |
| Sniper AI patrol X amplitude | `SniperAI.tsx:123` | `18.0 m` (hardcoded) | **`bounds.maxX * 0.78`** | `0.70–0.85 × maxX` | Fixes 49.6% wasted off-map patrol time on 28m-wide maps (`toyroom`, `kitchen`, `pool`, `candy`). |
| Sniper AI decoy distraction cap | `SniperAI.tsx:51-58` | Infinite (full decoy life) | **`2.6 s`** + 1 bait shot | `2.0–3.2 s` | Preserves decoy value (1 safe `~20m` dash) while eliminating full-map stunlock exploit. |
| Classic `final-low-l/r` height | `mapData.ts:128-129` | `0.90 m` | **`1.20 m`** (`y=0.60`) | `1.15–1.30 m` | Fixes crouch exposure (`0.95m > 0.90m`) for players and AI `crouchZone` waypoints. |
| Classic `medkitPos` & `mid-med-cover` | `mapData.ts:49,116` | `[0,0.5,2]`, `H=1.24m` | **`[0,0.5,1.4]`**, **`H=1.40m`** | `z: 1.2–1.6`, `H: 1.35–1.45` | Places Medkit squarely inside crouch shadow (`1.40m`). |
| Toyroom `medkitPos` | `mapData.ts:62` | `[0, 0.5, 10]` (clipped!) | **`[-1.2, 0.5, 14.0]`** | `z: 13.7–14.5` | Moves Medkit out of `toy-books` into its `1.88m` south crouch shadow. |
| Kitchen/Pool/Candy `medkitPos` | `mapData.ts:75` | `[0, 0.5, 8]` (exposed!) | **`[-0.8, 0.5, 13.3]`** | `z: 13.0–13.8` | Moves Medkit behind `kit-fruit-m` into its `1.97m` south crouch shadow. |
| Medkit channel time & still check | `TacticalItems.tsx:61-62` | `3.0s`, `moved < 0.08` | **`2.4 s`**, **`v_inst < 0.45 m/s`** | `2.2–2.6s`, `0.35–0.60 m/s` | Fixes FPS-dependent exploit; remains > `2.3s` bolt cycle so cover/smoke is still mandatory. |
| Candy Trampoline impulse | `RunnerController.tsx:227` | `y=12.2, dz=-3.5` | **`y=8.2`**, clamped **`v_z ∈ [-11.5,-7.5]`**, `0.6s` CD | `y: 7.5–9.0` | Cuts hangtime from `2.49s` to `1.67s` (< bolt cycle) and caps vault to `12.5–19.2m`. |
| Pool Fountain push & cycle | `RunnerController.tsx:231-239` | `14 m/s²` flat, always on | **`22 m/s²`** radial falloff, **`5.5s`** cycle (`2.5/0.8/2.2s`) | `18–26 m/s²`, `5–6s` | Eliminates `fx=0` jitter; creates readable timing windows with meaningful center-shove threat. |
| Kitchen Steam cycle *(spec)* | *(Scene component)* | *Not in read scope* | **`8.7s`** (`4.0s` off / `1.2s` cue / **`3.5s`** LOS plume, `R=3.8m`) | Plume `3.0–4.0s` | Bridges `13.8m` left gap (`1.75s` sprint / `3.77s` wounded) as natural timed cover. |
| Toy Room Train *(spec)* | *(Scene component)* | *Not in read scope* | **`v=6.5 m/s`**, **`L=11m`**, **`H=2.4m`**, `11.6s` cycle, non-lethal knockback | `v: 5.5–7.5 m/s` | Functions as pace-matched moving cover across the `13.7m` track gap. |
| Breakable Cover HP *(spec)* | *(`gameStore.ts`)* | *Not in read scope* | **Light: `2` shots**, **Heavy: `3` shots** (+ 50% crack cue) | `2–3` shots | `2` shots = `2.3s` warning window; prevents paper-cover frustration and indestructible stalling. |
| Tactical Pickup Placement *(spec)* | *(`gameStore.ts`)* | *Not in read scope* | **2 Smoke** (early flank `z≈+20`, mid-late risk `z≈-10`); **2 Decoy** (off-axis cover edges) | 3–4 total/map | Rewards lateral risk-taking with tools required to solve the Zone 4 killzone. |

---

## 7. Simulation Validation Spec

Run a 1,000-trial headless Monte Carlo simulation per map (AI Sniper vs. simulated Runner skill tiers: *Novice*, *Tactical*, *Optimal*) before/after applying tuning:

- **Fixed Constants:** `dt = 1/60s`, `T_lock = 0.85s`, `T_bolt = 2.30s`, `P_headshot_stand = 0.22`, `P_headshot_crouch_prone = 0.00`, `spread = 0.28`, `hitRadius = 0.85m`.
- **Target Balance Envelope (Runner Solo vs. Sniper AI):**
  - *Novice Runner* (mostly sprinting, rare baiting): **20%–30%** escape rate.
  - *Tactical Runner* (crouch/prone cover + bolt-window dashing + 1 item): **50%–65%** escape rate.
  - *Optimal Runner* (baits shots, uses Smoke/Decoy for Zone 4, uses map hazards): **75%–85%** escape rate.
- **Health Checks (Fail Conditions):**
  - Any map where `escape_rate(Wounded, Tactical) < 15%` -> wounded death spiral still active.
  - Any map where `escape_rate(No-Cover Sprint) > 25%` -> Sniper patrol or lock-on too weak (currently triggered on narrow maps due to `18m` patrol bug).
  - Average match length target: **42s–65s** (with `~12–18` Sniper shots fired per match).

---

## 8. Open Concerns & Unverified Dependencies

- **Pool & Candy Cover Architecture (`mapData.ts:190`)**: `getObstacleAABBs()` currently routes `'pool'` and `'candy'` to `MAP_COVERS` (Classic). Dedicated `POOL_COVERS` / `CANDY_COVERS` (or explicit routing to `KITCHEN_COVERS` if geometry is shared) must be wired before shipping.
- **Unverified External Constants**: Breakable crate HP, Smoke radius/duration, Decoy duration, pickup spawn coordinates, Human Sniper bolt-action cooldown, Kitchen steam timer, and Toy Room train speed/hitbox live outside the 4 inspected files (`gameStore.ts`, `SniperController.tsx`, and map scene files) and must be cross-checked against §6's recommended values.
