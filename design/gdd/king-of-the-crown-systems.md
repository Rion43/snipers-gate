# TAÇ KAPMACA (King of the Crown) — Systems & Balance GDD

**Project:** SNIPER'S GATE — Party Mode  
**Document Owner:** Game Designer  
**Status:** Ready for Implementation & Tuning  
**Target Mode:** 6-Player Free-For-All (1 Local Player + 5 AI Bots)  
**Arena:** Multi-Level Castle & Trampoline Arena (Central Elevated Throne Platform at `y = 2.6m`)

---

## 1. Overview

**TAÇ KAPMACA (King of the Crown)** is a fast-paced, 6-player free-for-all party brawler set in a multi-level castle arena laced with ramps and high-launch trampolines. A single glowing Golden Crown spawns on the central elevated Throne Platform (`y = 2.6m`). Players sprint, jump, bounce across levels, punch, dash, and trigger one randomly rolled match ability (`[E]` / Touch) to steal the Crown and hold it for a cumulative **25.0 seconds** to win immediately (with a **90.0-second** match timer tiebreaker). Every Crown steal triggers a crisp **45ms hit-stop**, golden particle burst, and launches the Crown on a readable parabolic arc with a **0.80s former-holder pickup lockout**, turning every knockout into an electric mid-air scramble.

---

## 2. Player Fantasy

### Target MDA Aesthetics
- **Challenge (Primary):** Mastering movement momentum, trampoline arcs, punch/dash spacing, and ability timing under 5-way pursuit pressure.
- **Sensation (Primary):** Tactile, slapstick physicality — 45ms hit-stop punches, spring-loaded trampoline launches onto the 2nd floor, shimmering golden crown arcs, and radial shockwave knockbacks.
- **Fantasy (Secondary):** Being the untouchable "King of the Castle" weaving across battlements while five rivals dive and whiff behind you — or pulling off a last-second mid-air snatch at 24.2 seconds.
- **Fellowship / Social Energy (Secondary):** Even with 5 bots, expressive role-based AI (chasers, interceptors, high-ground ambushers) creates hilarious party-game chaos reminiscent of *Fall Guys* ("Tail Tag" / "Pegwin Pursuit") and *Super Mario Party* crown scrambles.

### Self-Determination Theory (SDT) Alignment
- **Autonomy:** Every player can choose aggressive brawler play (punch/dash interceptions), vertical parkour (trampoline/ramp juking), or opportunistic scavenging (lurking near scrambles). Each of the 4 abilities works both offensively (chasing) and defensively (holding), preventing dead buttons.
- **Competence:** Clear 0.5s micro-feedback on every hit (45ms hit-stop, knockback arc, audio hit), unambiguous crown visibility (3D spinning crown + thick golden ground ring + tall light beam), and transparent grace/lockout timers ensure players always know *why* a steal succeeded or failed.
- **Flow & Sawtooth Pacing:** Matches naturally oscillate between **high-tension chases** (holder ticking up), **explosive climax** (steal hit-stop + parabolic scramble), and **brief reset** (1.0s steal grace as the new holder breaks away). At 20.0s+ crown time, audio ticks and beam intensity escalate to peak flow-channel excitement.

---

## 3. Detailed Design

### 3.1 Match Flow & Win Conditions

| Phase | Duration | Rules & Behavior |
|---|---|---|
| **Countdown** | `3.0s` | Players frozen at 6 symmetrical ground-level spawn points facing the central Throne (`y = 2.6m`). Crown hovers in `SPAWN_IDLE` on Throne. At `t = 0.0s`, each player's random match ability unlocks (`ability_unlock`) and match begins (`countdown_go`). |
| **Active Match** | Up to `90.0s` | Crown holder's personal `crownTime` increments at `+1.0 s/s` while in `HELD` state (including during the `1.0s` steal grace). First player to reach `crownTime >= 25.0s` wins immediately. |
| **Match Cap Tiebreaker** | At `90.0s` | If no player reaches `25.0s`, highest `crownTime` wins. Tiebreaker hierarchy: (1) Longest single continuous hold, (2) Total Crown steals, (3) Closest distance to Crown at `t = 90.0s`. |
| **Victory Celebration** | `4.0s` | Winner locked in victory pose with Crown, `confetti` + `victory` SFX triggered, scoreboard displayed. |

---

### 3.2 Movement & Combat Tuning

All movement, damping, timers, and physics MUST be frame-rate independent using clamped `dt` (`dt = min(rawDt, 0.05)`) and exponential damping (`1 - Math.exp(-lambda * dt)`).

#### Movement Parameters
- **Chaser Walk Speed (`v_chaser`):** `8.0 m/s`
- **Crown Holder Walk Speed (`v_holder`):** `7.52 m/s` (`0.94x` — a **-6% speed trade-off**).
  - *Design Rationale:* Equal speed allows a skilled holder to kite in an infinite circle indefinitely because chasers lose speed on micro-turns. A subtle `-6%` penalty forces the holder to use verticality (ramps/trampolines), sharp corner cuts, and abilities to survive, while still feeling nimble and never sluggish.
- **Ground Acceleration / Deceleration Damping:** `lambda_ground = 16.0 s^-1` (snappy start/stop).
- **Air Control Damping:** `lambda_air = 5.5 s^-1`; horizontal air speed cap `8.4 m/s` (preserves dash/trampoline momentum while enabling mid-air steering onto the 2nd floor).
- **Gravity (`g`):** `-28.0 m/s^2` (crisp party-brawler arc, zero floatiness).
- **Jump:**
  - Vertical impulse: `vy = 9.0 m/s` (Apex = `1.45m`, air time = `0.64s`).
  - Coyote time: `0.11s` after leaving a ledge.
  - Jump input buffer: `0.12s` before landing.
- **Trampoline Bounce Pads:**
  - Vertical impulse: `vy = 14.8 m/s` (Apex = `3.91m`, air time = `1.06s` — cleanly clears the `y = 2.6m` Throne Platform with `1.31m` vertical margin).
  - Horizontal assist: `1.15x` current horizontal velocity; if player's horizontal speed is `< 3.5 m/s`, applies a `3.5 m/s` nudge toward the arena center so standing jumps still arc onto the upper deck.
  - Per-player pad re-trigger cooldown: `0.35s` (prevents double-triggering on the same frame).

#### Combat Actions
1. **Punch (`LMB` / Touch Button):**
   - Timing: Windup `0.06s` -> Active Hitbox `0.10s` -> Recovery `0.24s` | Total Cooldown: `0.55s`.
   - Hitbox: Forward cylinder/cone — Reach `2.20m`, Horizontal cone `100°` (`±50°` from facing vector, `dot >= 0.643`), Vertical tolerance `±1.25m`.
   - **Hit vs Crown Holder (when `stealGraceTimer <= 0`):** Triggers **Crown Steal** + `45ms` hit-stop (applied to attacker & victim) + Knockback `11.5 m/s` horizontal away from attacker + `4.2 m/s` upward pop + `0.32s` stagger.
   - **Hit vs Crown Holder (during `1.0s` Steal Grace):** No steal, no hit-stop, reduced knockback `5.75 m/s` (`50%`) + `0.15s` brief flinch + golden shield deflect flash.
   - **Hit vs Non-Holder:** Knockback `9.5 m/s` horizontal + `3.5 m/s` upward pop + `0.25s` stagger (lets players knock rivals off ramps or away from a loose crown).
   - **Stagger State:** Victim horizontal input authority reduced to `25%`, cannot Punch, Dash, or use Abilities for stagger duration.

2. **Dash (`SHIFT` / Touch Button):**
   - Speed & Duration: `17.5 m/s` burst along movement/facing direction for `0.18s` (`~3.15m` travel distance), followed by `0.06s` end-lag.
   - Cooldown: `2.40s` (Chaser) / `2.60s` (Crown Holder — slight `+0.20s` pressure).
   - Active Collision Hitbox: `1.25m` sphere around caster during dash frames `[0.02s, 0.16s]`.
   - **Dash into Crown Holder (when `stealGraceTimer <= 0`):** Triggers **Crown Steal** + `45ms` hit-stop + Knockback `10.5 m/s` horizontal + `3.8 m/s` upward pop + `0.35s` stagger; caster dash ends cleanly on impact (`0.08s` recoil stop).
   - **Dash into Non-Holder:** Light shoulder bump (`4.5 m/s` impulse, no stagger).

---

### 3.3 Crown Physics & Pickup State Machine

```mermaid
stateDiagram-v2
    [*] --> SPAWN_IDLE : Match Start at Throne (0, 2.6, 0)
    SPAWN_IDLE --> HELD : Any player enters 1.35m pickup radius
    HELD --> LOOSE : Punch/Dash/ShockPush Steal (stealGrace == 0)
    LOOSE --> HELD : Eligible player enters 1.35m radius (lockout checks pass)
    LOOSE --> RESPAWNING : y < -2.0m OR looseTime > 12.0s OR stuck out-of-bounds
    RESPAWNING --> SPAWN_IDLE : After 0.40s golden beam teleport
    HELD --> [*] : holder.crownTime >= 25.0s OR matchTime >= 90.0s
    LOOSE --> [*] : matchTime >= 90.0s
```

#### Crown States & Rules
- **`SPAWN_IDLE`:** Hovering at `(0, 2.6 + 0.55, 0)` on the Throne Platform, rotating at `90°/s` with `±0.12m` vertical sine bob. Zero gravity until first pickup.
- **`HELD`:**
  - Locked above `holderId` at `holder.pos + (0, 1.95, 0)`, spinning at `160°/s`.
  - **Visibility Signifiers:** Spinning 3D Golden Crown + thick golden ground ring (`radius = 1.15m`, projected onto floor beneath holder) + tall subtle translucent golden light beam (`height = 14.0m`, `radius = 0.55m`, visible across all castle levels).
  - **New-Holder Steal Grace (`stealGraceTimer`):** **`1.00s`** upon every pickup. Prevents 6-player mosh-pit ping-pong where a player grabs the crown and loses it on the very next frame. Indicated by a golden shimmer ring around the holder's torso. `crownTime` ticks normally during this `1.00s`.
- **`LOOSE` (Parabolic Arc Physics):**
  - Spawn position on Steal: `formerHolder.pos + (0, 1.80, 0)` immediately after the `45ms` hit-stop resolves.
  - Launch velocity:
    - Vertical: `vy = 10.5 m/s`
    - Horizontal speed: `v_h = random(5.5, 7.2) m/s`
    - Horizontal direction: `normalize(formerHolder.pos - attacker.pos)` rotated on Y-axis by `random(-35°, +35°)` (keeps the launch juicy and slightly unpredictable so the attacker must chase the bounce rather than auto-catching).
  - Gravity: `g_crown = -24.0 m/s^2` (slightly floatier than players for readability and mid-air interceptions).
  - Floor / Platform Bounce: `vy_new = -vy * 0.58` (restitution `0.58`), `vx_new = vx * 0.78`, `vz_new = vz * 0.78`. Transitions to resting hover (`vy = 0`, gentle bob) once grounded and `|vy| < 1.2 m/s`.
  - Arena Wall Clamping: If Crown position exceeds playable arena perimeter (or collides with castle parapet/pillar), reflect horizontal velocity with `e_wall = 0.65` and clamp position `0.80m` inside the valid boundary.
  - **Pickup Eligibility & Lockouts:**
    - Pickup volume: `1.35m` horizontal radius, `±1.40m` vertical tolerance.
    - **Former-Holder Pickup Immunity:** **`0.80s`** (`formerHolderLockout`). The knocked-out holder cannot pick up the Crown for `0.80s`.
    - **Attacker Micro-Delay:** **`0.22s`** (`attackerPickupDelay`). Prevents the attacker from snapping the Crown back on frame 1 before the parabolic pop is visible.
    - **Global Launch Minimum:** **`0.18s`** (`looseAge`). Ensures bystanders standing inside the hit don't swallow the launch animation before it clears the holder's head.
- **`RESPAWNING`:**
  - Triggered automatically if: `crown.y < -2.0m` (fell off world), OR `looseAge >= 12.0s` (unclaimed), OR Crown rests for `> 1.5s` on an invalid/unreachable surface (`y > 6.5m` or outside nav-bounds).
  - Plays `0.40s` golden recall beam VFX + `powerup` SFX, then resets to `SPAWN_IDLE` at `(0, 2.6, 0)`.

---

### 3.4 Four Unique Crown Mode Abilities (`[E]` / Touch Button)

At match start, each of the 6 players is assigned **1 random ability** for the entire match. To guarantee variety, the 5 bots draw from a shuffled deck containing at least one copy of all 4 abilities plus 1 random extra; the local player rolls uniformly (`25%` each). Cooldowns begin **after** active duration ends.

| Ability Key | Turkish Name | Cooldown | Active / Effect | Offensive Use (Chasing) | Defensive Use (Holding) |
|---|---|---|---|---|---|
| `turbo_sprint` | **Süper Depar** | `9.0s` | `3.0s` duration: **`1.45x` move speed** (`11.6 m/s` chaser / `10.9 m/s` holder) + immune to non-holder dash bumps. | Closes gap on holder even across long castle corridors. | Breaks away from 2–3 chasers and outruns interceptors. |
| `crown_magnet` | **Taç Mıknatısı** | `10.0s` | **Context-sensitive:**<br>1) Crown `LOOSE` within **`7.0m`** (LOS): pulls Crown to caster at `18.0 m/s` for up to `0.65s` (respects `0.80s` lockout).<br>2) Crown `HELD` by rival within **`8.5m`**: magnetic lunge toward holder (`16.5 m/s` for `0.28s`) + tugs holder `2.5m` closer; contact within `1.25m` triggers Dash-Steal.<br>3) Caster holds Crown: **`1.2s` Magnetic Grip** (`-50%` incoming knockback, refreshes `+0.4s` steal grace if grace is inactive). | Snatches loose crowns out of mid-air scrambles or closes distance for a steal. | Survives corner pressure by shrugging off knockback near ledges. |
| `shock_push` | **Şok İtme** | `8.5s` | Instant **`5.0m`** radial shockwave (`±2.0m` height). Pushes all enemies outward at `15.5 m/s` (tapers to `10.1 m/s` at `5.0m` edge) + `5.5 m/s` upward pop + `0.45s` stagger. **Triggers Crown Steal** if hitting an ungraced holder; pushes `LOOSE` crown away at `11.0 m/s`. | Multi-player disruption + guaranteed steal in tight crowds. | Premier "get off me!" escape when cornered with the Crown. |
| `sky_leap` | **Yüksek Sıçrama** | `7.5s` | Instant vertical launch **`vy = 15.8 m/s`** (Apex = `4.46m` — effortlessly vaults from ground `y = 0` onto the `y = 2.6m` Throne Platform) + `5.0 m/s` forward boost. | Ambush the Throne Platform directly without needing a ramp or trampoline. | Instant vertical escape from ground-level encirclement. |

---

### 3.5 Smart Bot AI Behavior Tree (5 Bots + Dynamic Scaling up to 6)

#### Performance & Tick Budget
- **Total AI Budget:** `< 2.0 ms/frame` across all bots (`<= 0.35 ms/bot`).
- **Staggered Decision Tick:** Behavior tree & pathing evaluate at `10 Hz` (`0.10s`), staggered across frames (bot `i` updates when `frameCount % 5 == i`). Steering velocity smoothing runs every frame.
- **Humanization:** Bots apply `0.12–0.22s` reaction delay before firing a steal Punch/Dash, `±8°` aim variance, and a `1.0s` stuck-recovery check (if displacement `< 0.5m` while trying to move, jump + steer `90°` off obstacle normal).

#### Behavior Tree Hierarchy

```mermaid
flowchart TD
    Root["Bot AI Tick (10 Hz)"] --> CheckState{"Crown State?"}
    CheckState -- "LOOSE / SPAWN_IDLE" --> CheckLock{"Former-Holder Lockout > 0?"}
    CheckLock -- Yes --> Deny["DENY_RIVALS: Punch nearest rival near crown"]
    CheckLock -- No --> Scramble["SCRAMBLE: Sprint to predicted landing P_land"]
    Scramble --> HighCheck{"P_land.y > bot.y + 1.2m?"}
    HighCheck -- Yes --> Climb["Use sky_leap OR nearest Trampoline / Ramp"]
    HighCheck -- No --> MagCheck{"crown_magnet ready & dist <= 6.8m?"}
    MagCheck -- Yes --> CastMag["Cast crown_magnet"]
    MagCheck -- No --> DirectRun["Sprint + Dash to P_land"]

    CheckState -- "HELD by Self" --> Evade["EVADE_KITE: Threat repulsion + Circular kiting"]
    Evade --> DefAbil{"Pressured (enemy < 4.0m)?"}
    DefAbil -- Yes --> CastDef["Use shock_push / turbo_sprint / sky_leap / magnet grip"]
    DefAbil -- No --> VertSeek["Every 3.5-5.5s or near wall: Route to Trampoline / Ramp"]

    CheckState -- "HELD by Other" --> RoleSplit["Coordinator Role Assignment (every 0.4s)"]
    RoleSplit --> R1["2x CHASE_DIRECT: Sprint straight to holder"]
    RoleSplit --> R2["2x INTERCEPT: Cut off holder.pos + holder.vel * t_lead"]
    RoleSplit --> R3["1x HIGH_GROUND: Take Trampoline/Ramp to y=2.6m & ambush"]
    R1 & R2 & R3 --> AttackCheck{"In Range & stealGrace <= 0.1s?"}
    AttackCheck -- "dist <= 2.1m" --> DoPunch["Face holder -> Punch"]
    AttackCheck -- "2.1m < dist <= 4.4m" --> DoDash["LOS clear -> Dash"]
    AttackCheck -- "Ability Ready" --> DoOffAbil["Cast shock_push / crown_magnet / turbo_sprint"]
```

#### Role Assignment Rules (When Another Player Holds Crown)
Every `0.40s` (or immediately on holder change), the AI Coordinator sorts non-holder bots by 3D distance to the holder:
1. **Closest 2 Bots -> `CHASE_DIRECT`:** Direct pursuit vector to `holder.pos`. Uses ramps/trampolines if `holder.y - bot.y > 1.2m`.
2. **Next 2 Bots -> `INTERCEPT`:** Computes lead target `P_lead = clampToArena(holder.pos + holder.vel * clamp(dist / 10.0, 0.35, 1.15))`. Prevents the human holder from running simple outer-ring loops.
3. **Farthest Bot (1 Bot; 2nd farthest if 6 bots) -> `HIGH_GROUND`:** Routes to the nearest Trampoline pad or Ramp to claim the `y = 2.6m` elevated level. Once elevated, drops onto the holder when `horizontalDist < 4.5m` or guards the Throne if holder climbs up.

#### Evasion Logic (When Bot Holds Crown)
- Computes threat vector: `T = sum_{i in chasers within 9m} (normalize(bot.pos - chaser_i.pos) / max(dist_i^2, 1.0))`.
- Blends `0.55 * normalize(T) + 0.45 * tangentDir` (circular kiting around arena center). Flips `tangentDir` (`CW <-> CCW`) if a wall is `< 2.5m` ahead or `>= 2` chasers occupy the forward `90°` cone.
- Actively targets Trampoline pads when `dist_to_pad < 5.0m` and `nearest_chaser < 4.5m`, creating dramatic vertical chases.

---

### 3.6 Audio & Juice Event Matrix

All audio routes through the central `audioManager` using existing sound keys, with **per-key cooldown throttling** and slight random pitch jitter (`0.94–1.06`) to prevent overlapping buzzes in 6-player brawls.

| Gameplay Event | `audioManager` Key | Throttle | Pitch / Vol | Synchronized Visual & Physical Juice |
|---|---|---|---|---|
| Countdown 3, 2, 1 | `countdown_tick` | `0.8s` | `1.0 / 0.9` | Center HUD scale pop (`1.4x -> 1.0x`) |
| Match Start ("GO!") | `countdown_go` + `ability_unlock` | — | `1.0 / 1.0` | Ability HUD slot flashes gold; barrier drops |
| Punch Swing (Whiff) | `whoosh` | `0.12s` | `1.05 / 0.6` | Subtle fist swipe arc trail |
| Punch Hit (Non-Holder) | `punch` | `0.08s` | `0.95–1.05 / 0.8` | White impact spark + knockback arc |
| **Crown Steal (Punch/Dash/Shock)** | `punch` + `powerup` | `0.15s` | `0.92 / 1.0` | **45ms hit-stop**, golden radial burst, micro camera shake (`0.18m`), Crown parabolic arc trail |
| Dash Trigger | `whoosh` | `0.12s` | `0.90–1.0 / 0.75` | Speed lines / wind ribbon behind player |
| Trampoline Bounce | `spring` | `0.15s` | `0.95–1.08 / 0.9` | Pad squash-and-stretch + upward ring particles |
| Crown Pickup | `powerup` | `0.15s` | `1.12 / 1.0` | Golden ground ring ignites, tall beam rises, `1.0s` shield shimmer |
| Crown Auto-Respawn | `powerup` | `0.5s` | `0.85 / 0.85` | Vertical golden recall pillar on Throne (`0.4s`) |
| `turbo_sprint` Cast | `whoosh` + `powerup` | `0.2s` | `1.15 / 0.85` | Golden-cyan footstep trail + slight FOV punch (`+5°`) |
| `crown_magnet` Cast | `powerup` + `whoosh` | `0.2s` | `1.08 / 0.9` | Pulsing golden tether arc between caster and Crown/Holder |
| `shock_push` Cast | `punch` + `whoosh` | `0.2s` | `0.82 / 1.0` | Expanding `5.0m` golden-white ground shockwave ring |
| `sky_leap` Cast | `spring` + `whoosh` | `0.2s` | `1.18 / 0.95` | Upward golden feather/spark column under feet |
| Holder reaches `20.0s` / `22–24s` | `countdown_tick` | `1.0s` | `1.15–1.30 / 0.8` | Crown beam pulses brighter; HUD timer flashes gold-red |
| Match Victory (`25.0s` or `90.0s`) | `victory` + `confetti` | — | `1.0 / 1.0` | Confetti cannon bursts around winner, smooth winner orbit camera |

---

## 4. Formulas

### 4.1 Frame-Rate Independent Velocity Damping
```text
alpha = 1 - exp(-lambda * dt)
v_horiz = lerp(v_horiz, v_target, alpha)
```
- `lambda = 16.0` (ground), `5.5` (air), `dt = min(frameDt, 0.05)`.
- *Worked Example:* At `60 FPS` (`dt = 0.0167s`) on ground: `alpha = 1 - exp(-0.267) = 0.234` (reaches `90%` of target speed in `0.144s`). Identical time-to-speed at `30 FPS` or `144 FPS`.

### 4.2 Jump, Trampoline & Sky Leap Apex Heights
```text
h_apex = (vy^2) / (2 * |g|)
t_air  = (2 * vy) / |g|
```
With `|g| = 28.0 m/s^2`:
- **Normal Jump (`vy = 9.0`):** `h_apex = 81 / 56 = 1.45m`, `t_air = 0.64s` (cannot jump directly onto `2.6m` Throne).
- **Trampoline (`vy = 14.8`):** `h_apex = 219.04 / 56 = 3.91m`, `t_air = 1.06s` (clears `2.6m` Throne by `+1.31m`).
- **Sky Leap (`vy = 15.8`):** `h_apex = 249.64 / 56 = 4.46m`, `t_air = 1.13s` (clears `2.6m` Throne by `+1.86m`).

### 4.3 Crown Parabolic Arc & Bounce
```text
y(t)  = y0 + vy0 * t + 0.5 * g_crown * t^2
v_y'  = -v_y * e_floor    (e_floor = 0.58)
v_xz' =  v_xz * mu_floor  (mu_floor = 0.78)
```
- Launch from ground holder (`y0 = 1.8m`, `vy0 = 10.5 m/s`, `g_crown = -24.0 m/s^2`):
  - Peak height: `1.8 + 110.25 / 48 = 4.10m` at `t = 0.438s`.
  - First floor impact (`y = 0`): `t = 1.02s`, impact `vy = -13.98 m/s`, rebounds at `vy' = +8.11 m/s` (2nd bounce apex `1.37m`).
  - Horizontal travel before 1st bounce at `v_h = 6.35 m/s`: `6.48m` (creates a readable mid-court scramble).

### 4.4 Shock Push Radial Knockback Falloff
```text
t_falloff = clamp((dist - 2.5) / (5.0 - 2.5), 0.0, 1.0)
kb_horiz  = lerp(15.5, 10.1, t_falloff)   // m/s
```
- At `dist <= 2.5m`: `15.5 m/s` horizontal + `5.5 m/s` vertical.
- At `dist = 5.0m`: `10.1 m/s` horizontal + `5.5 m/s` vertical.

### 4.5 AI Interceptor Lead Target
```text
t_lead = clamp(distance(bot.pos, holder.pos) / 10.0, 0.35, 1.15)
P_lead = clampToPlayableArena(holder.pos + holder.vel * t_lead)
```

---

## 5. Edge Cases & Degenerate Strategy Mitigations

| Edge Case / Exploit | Handling & Design Mitigation |
|---|---|
| **Simultaneous Crown Steal (2 attackers hit holder on same tick)** | First processed attacker triggers `HELD -> LOOSE` and receives `0.22s` `attackerPickupDelay`; second attacker's hit resolves as a normal non-holder punch against the staggered former holder. Never spawns duplicate crowns. |
| **Simultaneous Pickup (2 eligible players enter `1.35m` on same tick)** | Awarded to the player with smaller 3D distance to Crown center; tiebreaker by higher `looseAge` eligibility (non-attacker preferred if exact tie). |
| **Zero-Length Direction Vector (`attacker.pos == holder.pos`)** | If `length(holder.pos - attacker.pos) < 0.001`, fallback launch horizontal direction to `attacker.facingDir` (prevents `NaN` normalization). |
| **Mosh-Pit Ping-Pong (instant re-steals)** | Mitigated by **`1.00s` `stealGraceTimer`** on pickup + **`0.80s` `formerHolderLockout`** + **`0.22s` `attackerPickupDelay`**. Guarantees every steal produces a visible arc and a brief escape window. |
| **Infinite Outer-Ring Kiting (Degenerate Strategy)** | Mitigated by `-6%` holder speed (`7.52` vs `8.0 m/s`) + 2 AI `INTERCEPT` bots cutting off velocity vectors + `crown_magnet` lunge + `turbo_sprint`. |
| **Corner / Pillar Camping with `shock_push`** | `shock_push` has an `8.5s` cooldown; 2 direct chasers + 2 interceptors stagger their pressure so a single push cannot stall indefinitely. |
| **Crown Stuck on Roof / Behind Wall / Below Floor** | Wall reflection clamps Crown `0.80m` inside bounds; `RESPAWNING` watchdog resets Crown to Throne `(0, 2.6, 0)` if `y < -2.0m`, `y > 6.5m` resting, or `looseAge > 12.0s`. |
| **Crown Magnet Through Solid Walls** | `crown_magnet` loose-crown pull performs a spherecast/raycheck; if Crown hits a solid wall/pillar during pull, pull terminates cleanly and Crown drops beside the wall (prevents clipping through castle geometry). |
| **Hit-Stop Desyncing Match Timer** | The `45ms` hit-stop freezes **only** the attacker, victim, and Crown launch start — the global `90.0s` match clock and the other 4 players continue smoothly so multiplayer/6-bot simulation never stutters. |

---

## 6. Dependencies & Integration Contracts

| System | Direction | Contract / Data Flow |
|---|---|---|
| **Physics / Character Controller** | Reads & Writes | Consumes `v_chaser`/`v_holder`, `lambda_ground`/`lambda_air`, gravity, dash/knockback impulses, and `hitStopTimer` per entity. Provides grounded state, collision normals, and trampoline pad triggers. |
| **Crown Manager** | Core Owner | Owns `CrownState`, `holderId`, `crownTime[6]`, `stealGraceTimer`, `formerHolderLockout`, `attackerPickupDelay`, and ballistic bounce update. Emits `onCrownPickup`, `onCrownSteal`, `onCrownRespawn`, `onMatchWin`. |
| **Ability System** | Bidirectional | Reads `CrownState` & `holderId` (for `crown_magnet` context & `shock_push` steals). Writes velocity impulses, speed multipliers, and cooldown timers. |
| **Bot AI Coordinator** | Reads -> Input | Reads `CrownState`, all 6 player transforms/velocities, trampoline/ramp waypoint positions, and bot cooldowns. Outputs virtual movement vector + action triggers (`jump`, `punch`, `dash`, `ability`) into the same controller interface as the local player. |
| **Renderer / VFX** | Subscribes | Subscribes to Crown events & `holderId` to render spinning 3D Crown, golden ground ring, `14m` light beam, `1.0s` grace shimmer, hit-stop burst, and ability VFX. |
| **HUD / UX** | Subscribes | Displays 6-player `crownTime / 25.0s` progress bars, `90.0s` match timer, rolled `[E]` ability icon + cooldown radial, and mobile touch buttons (`Punch`, `Dash`, `Ability`, `Jump`). |
| **AudioManager** | Subscribes | Consumes event triggers mapped to existing keys (`punch`, `whoosh`, `spring`, `powerup`, `confetti`, `victory`, `countdown_tick`, `countdown_go`, `ability_unlock`) with per-key throttle table. |

---

## 7. Tuning Knobs

All values below MUST live in a dedicated config module (e.g., `src/data/kingOfTheCrownConfig.ts` or `assets/data/king-of-the-crown.json`) and never be hardcoded in simulation loops.

| Knob | Category | Default | Tuning Range | Rationale |
|---|---|---|---|---|
| `chaserWalkSpeed` | Feel | `8.0 m/s` | `7.0 – 9.5` | Snappy arena traversal across castle wings |
| `holderSpeedMult` | Curve | `0.94` (`-6%`) | `0.90 – 1.00` | Prevents infinite kiting without feeling sluggish |
| `gravity` | Feel | `-28.0 m/s^2` | `-24.0 – -32.0` | Crisp, non-floaty jumps and trampoline arcs |
| `trampolineVy` | Feel | `14.8 m/s` | `13.5 – 16.5` | Must reliably clear `y = 2.6m` Throne Platform |
| `punchRange` / `punchConeDeg` | Feel | `2.2m` / `100°` | `1.8–2.6m` / `80–120°` | Generous party-brawler hit feel on desktop & touch |
| `dashSpeed` / `dashCooldown` | Feel / Gate | `17.5 m/s` / `2.4s` | `15–20` / `1.8–3.2s` | High-skill burst closure; `2.6s` for holder |
| `hitStopDuration` | Feel | `0.045s` (`45ms`) | `0.035 – 0.060s` | Punchy steal impact without slowing match flow |
| `crownLaunchVy` / `bounceRestitution` | Feel | `10.5 m/s` / `0.58` | `8.5–12.5` / `0.45–0.70` | High visibility parabolic arc + 2 juicy bounces |
| `formerHolderLockout` | Gate | `0.80s` | `0.60 – 1.00s` | Confirmed spec; prevents instant snap-back |
| `stealGraceTimer` | Gate | `1.00s` | `0.70 – 1.25s` | Prevents 6-player mosh-pit ping-pong |
| `winCrownSeconds` | Gate | `25.0s` | `20.0 – 35.0s` | Target match length `55–80s` with 6 players |
| `matchTimeCap` | Gate | `90.0s` | `75.0 – 120.0s` | Guarantees crisp party-mode session length |
| `abilityCooldowns` (`turbo/magnet/shock/leap`) | Gate | `9.0 / 10.0 / 8.5 / 7.5s` | `6.0 – 14.0s` | ~5–8 ability casts per 60–90s match |
| `botReactionDelay` | Curve | `0.12 – 0.22s` | `0.08 – 0.35s` | Keeps bots competitive yet fair to human players |

---

## 8. Acceptance Criteria

### Functional Criteria
1. **Win & Tiebreaker:** First player to `25.0s` cumulative `crownTime` wins immediately; at `90.0s`, highest `crownTime` wins with deterministic tiebreak.
2. **Crown Steal Physics:** Punching, Dashing, or `shock_push`-ing an ungraced holder triggers `45ms` hit-stop, spawns Crown at `holder.pos + (0, 1.8, 0)` with `vy = 10.5 m/s`, bounces with `0.58` restitution, clamps inside arena walls, and blocks former holder pickup for `0.80s`.
3. **Steal Grace:** Newly crowned holder cannot lose the Crown for `1.00s` while their `crownTime` increments normally.
4. **Crown Safety Watchdog:** Crown falling below `y = -2.0m` or sitting unclaimed for `12.0s` auto-respawns on Throne `(0, 2.6, 0)` after `0.40s`.
5. **All 4 Abilities:** Each player rolls 1 ability at match start; `[E]` / Touch triggers exact effect and starts cooldown after active duration; `crown_magnet` handles `LOOSE`, `HELD` (rival), and `HELD` (self) states with zero dead-button cases.
6. **Bot AI Performance & Roles:** 5 bots execute within `< 2.0 ms/frame`, split `2 Direct / 2 Intercept / 1 High-Ground` when chasing, navigate ramps/trampolines to `y = 2.6m`, and use abilities contextually.
7. **Audio Throttling:** All events fire mapped `audioManager` keys with cooldown throttling so simultaneous hits never clip or buzz.

### Experiential Criteria (Playtest Validation)
1. **Readability Across Levels:** Playtesters can locate the Crown Holder within `< 0.5s` from any floor using the spinning 3D Crown, golden ground ring, and `14m` light beam.
2. **Chase Tension:** Average hold streak sits between `3.5s` and `7.5s` (neither instant 0.5s ping-pong nor uncatchable 25s sweeps), with matches finishing in `55–85s`.
3. **Ability Equity:** No single rolled ability exceeds `35%` win-rate in 20+ bot-vs-bot simulation runs (target `20–30%` each).
4. **Controls Parity:** Punch, Dash, Jump, and `[E]` Ability feel equally responsive on keyboard/mouse and mobile landscape touch controls.
