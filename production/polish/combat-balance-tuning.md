# SNIPER'S GATE — Combat & Mechanics Balance Tuning Spec

**Author:** Systems Designer  
**Date:** 2026-12-28  
**Scope:** Sumo Knockback Overhaul (`SumoScene.tsx`), Proportional Sniper Ammo & Scope Muzzle Smoke Fix (`gameStore.ts`, `SniperController.tsx`, `ParticleSystem.tsx`), and Outlier Audit for Crown (`CrownScene.tsx`) & Color Drop (`ColorDropScene.tsx`).

---

## 1. Sumo Mode — Knockback & Physics Rebalance

**Target Files:** `src/modes/sumo/SumoScene.tsx`, `src/modes/sumo/sumoStore.ts`  
**Player Issue:** *"Sumo'da aşırı uçuruyor bu savurmalar, aşırı aşırı savruluyor."*  
**Arena Reference (`crumblingArena.ts`):** Intact radius $R_0 = 11.15\text{ m}$ (spawn ring $r = 5.4\text{ m}$), shrinking in 4 bands down to core radius $R_{\text{core}} = 4.48\text{ m}$ at $t \ge 38\text{ s}$.

### 1.1 Root Cause Diagnosis (Feedback Loop Analysis)
Current Sumo knockback suffers from a **double-compounding positive feedback loop**:
1. **Excessive Base Impulses:** Normal punch (`16.2 m/s`), Dash tackle (`26.5 m/s`, up to `46.4 m/s` with Gold+Iron), Shockwave (`24.5 m/s`), and Giant Glove (`30.0 m/s`) launch targets `7.2m–16.5m` at **zero stagger**—enough to ring-out from center ring on a single hit.
2. **Low Air & Skid Drag:** `dragRate_air = 0.75/s` and `dragRate_kb = 2.6/s` let airborne targets glide across the entire Dohyo with negligible deceleration.
3. **Compounding Stagger Scaling:** `stagger` scales **both** horizontal speed (up to `2.05×`) **and** vertical launch (`upForce` up to `1.5×`). Higher vertical launch increases airtime spent in the `0.75/s` low-drag regime, causing knockback distance to scale super-linearly (~`26m+` at high stagger).

### 1.2 Tuned Knockback Formulas

#### Formula A — Horizontal & Vertical Knockback Impulse (`applyKnockbackHit`)

$$v_{x}' = 0.20 \cdot v_x + d_x \cdot F_h \cdot M_{\text{total}}, \qquad v_{z}' = 0.20 \cdot v_z + d_z \cdot F_h \cdot M_{\text{total}}$$

$$M_{\text{total}} = M_{\text{iron}} \cdot (1 + \min(0.65, S)) \cdot M_{\text{ice}}$$

$$v_{y}' = \max\Big(v_y,\; F_u \cdot M_{y,\text{iron}}(S)\Big), \qquad M_{y,\text{iron}}(S) = \begin{cases} 0.30 & \text{if target Iron} \\ \min(1.20,\; 0.88 + 0.30 \cdot S) & \text{otherwise} \end{cases}$$

$$S' = \min\big(0.65,\; S + \Delta S\big), \qquad \Delta S = \begin{cases} 0.24 & \text{if heavy} \\ 0.16 & \text{otherwise} \end{cases}$$

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| $v_x, v_z$ | float | $[-35, 35]\text{ m/s}$ | Target horizontal velocity before hit |
| $d_x, d_z$ | float | $[-1, 1]$ (unit vector) | Normalized knockback direction |
| $F_h$ | float | $[8.64, 18.22]\text{ m/s}$ | Attack base horizontal force (after attacker buffs) |
| $F_u$ | float | $[3.4, 5.62]\text{ m/s}$ | Attack base vertical launch velocity |
| $M_{\text{iron}}$ | float | $\{0.24, 1.0\}$ | Target Iron Body knockback resistance multiplier |
| $M_{\text{ice}}$ | float | $\{1.0, 1.18\}$ | Target standing on enemy Ice Trap multiplier |
| $S$ | float | $[0.0, 0.65]$ | Target accumulated stagger before hit (decays at $0.18/\text{s}$ after $2.5\text{ s}$ untouched) |
| $M_{\text{total}}$ | float | $[0.24, 1.947]$ | Combined knockback multiplier |
| $v_x', v_z', v_y'$ | float | bounded | Resulting target velocity immediately post-hit |

- **Output Range:** Bounded.
  - Minimum $M_{\text{total}} = 0.24$ (Iron Body, $S=0$, no ice) → normal punch $v_h' = 2.30\text{ m/s}$.
  - Maximum $M_{\text{total}} = 1.0 \times 1.65 \times 1.18 = 1.947$ (no Iron, max $S=0.65$, on ice).
  - Unbuffed normal punch ($F_h = 9.6$): $v_h' \in [2.30, 18.69]\text{ m/s}$.
  - Worst-case combo (Giant Glove + Gold + Iron + Air = $F_h = 20.94$, max $S=0.65$, on ice): $v_h' \approx 40.8\text{ m/s}$ — **recommend clamping post-hit horizontal speed** $\sqrt{v_x'^2 + v_z'^2} \le 24.0\text{ m/s}$ to prevent physics tunneling through collision checks.
- **Worked Example (Normal Punch, $S=0$, standing still, no buffs):**
  - $F_h = 9.6$, $F_u = 3.4$, $M_{\text{total}} = 1.0$, $M_y = 0.88$.
  - $v_h' = 9.6\text{ m/s}$, $v_y' = 2.99\text{ m/s}$, $S' = 0.16$.
  - With $g = 26.0\text{ m/s}^2$, $\lambda_{\text{air}} = 1.45/\text{s}$, $\lambda_{\text{kb}} = 4.2/\text{s}$, $t_{\text{kb}} = 0.34\text{ s}$:
    - Airtime $t_{\text{air}} = 2(2.99)/26 = 0.23\text{ s}$, $D_{\text{air}} = \frac{9.6}{1.45}(1 - e^{-0.334}) = 1.88\text{ m}$.
    - Landing speed $v_{\text{land}} = 6.87\text{ m/s}$, ground skid ($0.11\text{ s}$) $D_{\text{skid}} = 0.61\text{ m}$, post-KB stop $D_{\text{stop}} = 0.46\text{ m}$.
    - **Total travel distance = `2.95 m`** (down from `7.25 m`).

### 1.3 Exact Before → After Tuning Table (Sumo)

| Parameter (`SumoScene.tsx`) | Before | After | Resulting Travel ($S=0 \to S_{\max}$) |
|---|---:|---:|---|
| `doPunch` base `horizForce` | `16.2` | **`9.6`** | `7.25m → 13.1m` **⇒ `2.95m → 5.07m`** |
| `doPunch` base `upForce` | `5.2` | **`3.4`** | Snappy low arc instead of moon-launch |
| `doPunch` normal `stunMs` | `480` | **`340`** | Cleaner recovery & counterplay |
| `doPunch` forward lunge (`vx/vz += f * k`) | `4.5` | **`3.6`** | Less accidental self-ring-out |
| `giant_glove` `horizForce` mult | `1.85` (`30.0`) | **`1.50`** (`14.4`) | `16.5m` **⇒ `5.35m` ($S=0$) / `8.5m` ($S=0.48$)** |
| `giant_glove` `upForce` / `stunMs` | `8.8` / `760` | **`5.2` / `480`** | Strong KO finisher without wall-yeet |
| `iron_body` attacker punch / `upForce` mult | `1.20` / `1.15` | **`1.15` / `1.08`** | Keeps Iron Body tanky, not 1-shot |
| `gold_belt` attacker punch & dash mult | `1.25` | **`1.15`** | Rewards risk without breaking physics |
| `airPunch` mult | `1.15` | **`1.10`** | Rewarding jump-punch bonus |
| `dash` tackle base `dashForce` | `26.5` | **`13.2`** | `14.3m` **⇒ `4.56m` ($S=0$) / `7.6m` ($S_{\max}$)** |
| `dash` tackle `isIron` mult | `1.40` | **`1.20`** | Max Iron+Gold dash = `18.2` (was `46.4`) |
| `dash` tackle `upForce` / `stunMs` | `7.2` / `640` | **`4.4` / `420`** | Heavy tackle feel, ~1.55× normal punch |
| `dashSpd` (normal / iron) | `20.5` / `16.0` | **`17.5` / `14.5`** | Controllable dash recovery |
| `sumo_shockwave` base `horizForce` | `24.5` | **`14.5`** | `13.2m` **⇒ `5.25m` point-blank / `2.9m` rim** |
| `sumo_shockwave` `upForce` / `stunMs` | `7.2` / `640` | **`4.8` / `460`** | Reliable AoE ring-out near edge |
| `applyKnockbackHit` `stagger` cap | `1.05` | **`0.65`** | Max `1.65×` KB (was `2.05×`) |
| `applyKnockbackHit` `stagger` gain (norm/heavy) | `0.24` / `0.36` | **`0.16` / `0.24`** | ~4 punches to peak stagger |
| `applyKnockbackHit` `upForce` stagger scale | `min(1.5, 0.85 + 0.45*S)` | **`min(1.2, 0.88 + 0.30*S)`** | Eliminates double-compounding float |
| `applyKnockbackHit` velocity carry (`vx * k`) | `0.30` | **`0.20`** | Dampens multi-bot simultaneous hit spikes |
| `applyKnockbackHit` `onIce` hit mult | `1.25` | **`1.18`** | Distinct slip danger without instant death |
| Post-hit horizontal speed clamp | *(none)* | **`24.0 m/s`** | Hard safety ceiling against multi-hit spikes |
| `stagger` decay rate (after `2500ms`) | `0.14 /s` | **`0.18 /s`** | Faster neutral reset when disengaging |
| Physics `dragRate` (air / kb / ice) | `0.75` / `2.6` / `0.65` | **`1.45` / `4.2` / `1.15`** | Grounded, punchy arcs & skids |

**Tuning Lever Guide (Sumo):**
- Want slightly punchier ring-outs? Raise `doPunch` `horizForce` in `0.4` steps (`9.6 → 10.0`) before touching `dragRate`.
- Want faster late-round KOs? Raise `stagger` cap from `0.65 → 0.75`.

---

## 2. Sniper Mode — Proportional Ammo Scaling & Scope Muzzle Smoke

**Target Files:** `src/store/gameStore.ts`, `src/game/SniperController.tsx`, `src/game/ParticleSystem.tsx`  
**Player Issue:** *"Mermimiz de kişi sayısına göre orantılı bir şekilde ayarlasın."* + muzzle smoke blocking scope vision.

### 2.1 Proportional Sniper Ammo Formula (`calcSniperAmmo`)
Currently `ammoInMag = 5` and `ammoReserve = 10` (`total = 15`) are hardcoded in `startSoloMatch` and `startMultiplayerMatch`. With 7 runners in `sniper_solo`, 15 bullets allows only 1 miss across 14 required body shots; in 1v1 multiplayer, 15 bullets removes all ammo discipline.

#### Formula B — Runner-Proportional Sniper Ammo Pool

$$\text{SNIPER\_MAG\_SIZE} = 5$$

$$N_{\text{eff}} = \max(1,\; N_{\text{runners}})$$

$$A_{\text{total}}(N_{\text{eff}}) = \text{clamp}\big(3 \cdot N_{\text{eff}} + 3,\; 6,\; 45\big)$$

$$A_{\text{mag}} = \min(\text{SNIPER\_MAG\_SIZE},\; A_{\text{total}}), \qquad A_{\text{reserve}} = \max(0,\; A_{\text{total}} - A_{\text{mag}})$$

| Symbol | Type | Range | Description |
|--------|------|-------|-------------|
| $N_{\text{runners}}$ | int | $[0, 32]$ | Number of active runners spawned at match start (`Object.keys(runners).length` or `initialRunners.length`) |
| $N_{\text{eff}}$ | int | $[1, 32]$ | Clamped runner count (guards against empty lobby edge case) |
| $\text{SNIPER\_MAG\_SIZE}$ | int | `5` (const) | Magazine capacity (shared by `gameStore.ts` reload logic & `SniperController.tsx`) |
| $A_{\text{total}}$ | int | $[6, 45]$ | Total match ammunition (magazine + reserve) |
| $A_{\text{mag}}$ | int | `5` | Starting rounds loaded in magazine |
| $A_{\text{reserve}}$ | int | $[1, 40]$ | Starting reserve rounds |

- **Output Range:** Clamped to $A_{\text{total}} \in [6, 45]$, so $A_{\text{mag}} = 5$ always and $A_{\text{reserve}} \in [1, 40]$. Zero risk of negative reserve or zero-ammo softlock even if $N_{\text{runners}} = 0$.
- **Worked Examples:**

| Scenario | $N_{\text{runners}}$ | Before (`mag / res / total`) | After (`mag / res / total`) | Bullets / Runner |
|---|---:|---|---|---:|
| Multiplayer 1v1 | `1` | `5 / 10 / 15` | **`5 / 1 / 6`** | `6.00` |
| Multiplayer 1v2 | `2` | `5 / 10 / 15` | **`5 / 4 / 9`** | `4.50` |
| Multiplayer 1v3 | `3` | `5 / 10 / 15` | **`5 / 7 / 12`** | `4.00` |
| Solo Runner (`runner_solo`, 1+3 bots) | `4` | `5 / 10 / 15` | **`5 / 10 / 15`** | `3.75` |
| Multiplayer 1v5 | `5` | `5 / 10 / 15` | **`5 / 13 / 18`** | `3.60` |
| **Solo Sniper (`sniper_solo`, 7 bots)** | **`7`** | `5 / 10 / 15` | **`5 / 19 / 24`** | **`3.43`** |
| Multiplayer 1v10 | `10` | `5 / 10 / 15` | **`5 / 28 / 33`** | `3.30` |
| Large Lobby (14+ runners, capped) | `14+` | `5 / 10 / 15` | **`5 / 40 / 45`** | `≤ 3.21` |

- **Implementation Hook:** Export `SNIPER_MAG_SIZE = 5` and `calcSniperAmmo(runnerCount: number)` from `src/store/gameStore.ts`, call in both `startSoloMatch` (passing `Object.keys(runners).length`) and `startMultiplayerMatch` (passing `initialRunners.length`), and replace magic `5` in `startReload`, `finishReload`, and `SniperController.tsx` line 110.

### 2.2 Scope Muzzle Smoke Vision Fix
In `SniperController.tsx:172`, `emitParticleBurst([muzzleWorld.x, muzzleWorld.y, muzzleWorld.z], 'muzzle')` spawns 12 billboard particles (`size = 0.18–0.36m`, `life = 0.45–0.80s`, `gravity = -0.8` rising upward) at `1.55m` directly in front of the camera. At 6× zoom (`FOV = 10°`), these particles completely occlude the crosshair for up to `0.8s`.

| Parameter | Before | After | Rationale |
|---|---:|---:|---|
| `SniperController.tsx:172` emit condition | Always emits | **`if (!store.scoped)`** | Scope optic is never blinded by near-plane smoke |
| `ParticleSystem.tsx` `'muzzle'` count | `12` | **`6`** | Crisp hip-fire flash without fog |
| `ParticleSystem.tsx` `'muzzle'` `life` | `0.45 + rand*0.35` | **`0.14 + rand*0.10`** | Clears instantly before follow-up tracking |
| `ParticleSystem.tsx` `'muzzle'` `size` | `0.18 + rand*0.18` | **`0.07 + rand*0.06`** | Proportional to rifle barrel |
| `ParticleSystem.tsx` `'muzzle'` `gravity` | `-0.8` | **`0.4`** | Stops smoke rising into center crosshair |

---

## 3. Crown & Color Drop — Outlier Audit

### 3.1 Crown Mode (`CrownScene.tsx`, `crownStore.ts`)
- **Knockback & Timers Verdict:** Core numbers are healthy (`doPunch = 11.4` → ~3.6m push; `CROWN_WIN_TIME = 25s`, `CROWN_MATCH_DURATION = 90s`, `stealGrace = 1.2s`).
- **Outliers Found:**
  1. **Additive Velocity Stacking (`CrownScene.tsx:887, 1199`):** `doPunch` uses damped replacement (`target.vx = target.vx * 0.25 + dirX * 11.4`), whereas `dash` tackle (`t.vx += nx * 11.2`) and `shock_push` (`t.vx += nx * f`) are **purely additive**. Simultaneous hits on a dashing player can stack to `30+ m/s`. **Fix:** Switch both to damped replacement `t.vx = t.vx * 0.25 + nx * force` (and same for `vz`).
  2. **Tooltip Mismatch (`crownStore.ts:29`):** `crown_magnet` description states `7m` range, while `CrownScene.tsx:900` checks `dist < 9.5`. Sync description to `9.5m` (or tighten code to `7.5m`).

### 3.2 Color Drop Mode (`ColorDropScene.tsx`, `colorDropStore.ts`)
- **Knockback & Timers Verdict:** Healthy (`doShove` normal `9.8` → `1.97m` ≈ 0.73 tiles; `power_shove` `15.0` → `3.21m` ≈ 1.19 tiles; `waveDuration` `7.0s → 3.6s` floor vs `~2.4s` max corner-to-corner run at `7.8 m/s`).
- **Outliers Found:**
  1. **Unchecked Counter-Shove & 360° Radius (`ColorDropScene.tsx:500-510`):** `doShove` has no `attacker.shovedUntil < now` guard and hits in a full 360° circle (`d < 2.25`) without a facing check, allowing shoved players to instantly counter-shove mid-slide and bots to shove behind their backs. **Fix:** Guard `doShove` behind `local.shovedUntil < now` (or allow only front 180° `dot > 0 || d < 1.1`).
  2. **Tooltip Drift (`colorDropStore.ts:67, 75`):** `power_shove` says `1.8x` (actual `15.0 / 9.8 = 1.53x`) and `glitch_pulse` says `1.5 sn` (actual `1800ms = 1.8s`). Sync descriptions to match actual values.
