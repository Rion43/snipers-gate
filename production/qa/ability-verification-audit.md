# SNIPER'S GATE — Complete 30-Ability Code-Verified QA Audit

- **Story Type**: Logic + Integration (Multi-System Ability Verification)
- **Output Location**: `production/qa/ability-verification-audit.md`
- **Gate Level**: **BLOCKING**
- **Audit Date**: 2026-12-28
- **Auditor**: QA Tester (Code-Verified Source Audit)
- **Trigger**: Player report — *"X-ray özelliği bir işe yaramıyor. Büyük ihtimal çoğu özelliğimiz bir işe yaramıyor, X-ray dahil yani."*

---

## Executive Summary

| Mode | Total Abilities | WORKING | PARTIAL / BUGGY | BROKEN (Non-Functional) |
|---|---:|---:|---:|---:|
| **Sniper's Gate — Sniper Role** (+ Base `[T]` Thermal) | 4 | 1 | 2 | 1 (`thermal_pulse` / X-Ray) |
| **Sniper's Gate — Runner Role** | 12 | 6 | 4 | 2 (`clones`, `ant`) |
| **Giant Table Sumo** | 5 | 4 | 1 | 0 |
| **Color & Symbol Drop** | 5 | 5 | 0 | 0 |
| **Crown Chase** | 4 | 4 | 0 | 0 |
| **TOTAL** | **30** | **20** | **7** | **3** |

> [!CAUTION]
> **Multiplayer Systemic Defect**: `src/net/socketClient.ts` syncs **0 of 16** Sniper's Gate Chaos Mode abilities (`flashbang`, `clones`, `ant`, `bubble`, `ghost`, `playdead`, `confetti`, `popupbox`, `swap`, `freeze_shot`, `shockwave`, `thermal_pulse`). Every Sniper's Gate Chaos ability that affects another player is **client-local only** in Multiplayer.

---

## Complete 30-Ability Verification Table

### A. Sniper's Gate — Sniper Abilities (4 + Base `[T]` Thermal)

| # | Ability ID | Display Name | Status | Exact `file:line` | Root Cause / Verification Notes |
|---|---|---|---|---|---|
| 1 | `thermal_pulse` *(+ Base `[T]`/`[Q]` Thermal)* | **Termal Bakış (X-RAY)** | **BROKEN** | `src/game/RunnerAI.tsx:114-116`, `src/game/RunnerAvatar.tsx:136-142, 388-404`, `src/store/gameStore.ts:727-734` | **3 stacked bugs**: (1) `RunnerAI.tsx:114-116` forces ALL 7 bots to `brain.stance = 'prone'` on frame 1 of `store.thermalActive`, and within `0.12s` (`shouldSyncStore`, line 58) `RunnerAvatar.tsx:142` (`runner.stance !== 'prone'`) hides ALL 7 silhouettes for the remaining 2.88s! (2) `RunnerAvatar.tsx:392` uses lit `meshStandardMaterial` without `fog={false}`, dimming/washing out silhouettes behind walls on foggy/bright maps. (3) `thermal_pulse` shares `thermalActive` boolean with base `[T]` Thermal (`gameStore.ts:729, 1058`) with uncancelled `setTimeout`s, so overlapping them cuts X-Ray short. |
| 2 | `shockwave` | **Şok Dalgası** | **PARTIAL / BROKEN VS BOTS** | `src/game/SniperController.tsx:274-294`, `src/game/RunnerAI.tsx:86-91` | Blast push is `(4.2 - d) * 0.75`. For any bot at distance `1.27m < d < 4.2m` (91% of blast area), push `< 2.2m`, so `RunnerAI.tsx:87` (`if (extDist > 2.2)`) **completely ignores the push** and snaps the bot back on the next sync! Direct hits (`d <= 0.01`) also skip push (`d > 0.01`). |
| 3 | `freeze_shot` | **Buz Mermisi** | **PARTIAL / BUGGY** | `src/game/SniperController.tsx:181-185, 232-235`, `src/game/RunnerAI.tsx:95-102`, `src/game/RunnerAvatar.tsx:372-385` | Freezes bots for 2.5s with blue ice cube when a body shot lands, **but** `SniperController.tsx:183-185` immediately disarms `sniperFreezeShotArmed` on **any shot** (even misses, walls, crates) instead of "next hit" (`abilities.ts:198`), with no HUD armed indicator. Not synced in MP. |
| 4 | `rapid_bolt` | **Hızlı Sürgü** | **WORKING** | `src/store/gameStore.ts:735-742`, `src/game/SniperController.tsx:177-179` | Sets `sniperRapidBoltUntil = now + 5000`, clears `isBolting: false`, reduces bolt cycle from `0.92s` to `0.14s`. Minor UX gap: no persistent 5s active bar on HUD (toast only). |

---

### B. Sniper's Gate — Runner Abilities (12)

| # | Ability ID | Display Name | Status | Exact `file:line` | Root Cause / Verification Notes |
|---|---|---|---|---|---|
| 5 | `clones` | **Gölge Klonlama** | **BROKEN** | `src/game/SniperAI.tsx:69-120, 145`, `src/game/ChaosEntities.tsx:9-54`, `src/net/socketClient.ts` | Spawns 2 visual running clones, but `SniperAI.tsx` ONLY scans `store.runners` and **never targets or raycasts `clones`** (`RunningClone` never even updates live positions to store). Not synced in MP. **100% non-functional in both Solo and Multiplayer.** |
| 6 | `ant` | **Karınca Modu** | **BROKEN** | `src/game/SniperAI.tsx:80, 163, 179`, `src/game/RunnerAvatar.tsx:164-168`, `src/net/socketClient.ts:191-200` | Shrinks avatar + hitboxes to `0.45x` locally, but `SniperAI.tsx:179` uses hardcoded `horizDist < 0.85` and `spread = 0.28` without checking `target.miniUntil`! Not synced in MP. **Zero gameplay/evasion effect in Solo or Multiplayer.** |
| 7 | `sugar` | **Şeker Krizi** | **PARTIAL / TUNING BUG** | `src/game/RunnerController.tsx:55-62`, `src/game/abilities.ts:123` | Works mechanically (pink ring + speed boost for 3.5s), **but** applies `1.4x` (+40%) instead of advertised `+75%` (`abilities.ts:123`, `gameStore.ts:780`). |
| 8 | `swap` | **Rastgele Yer Değiştirme** | **PARTIAL / EDGE BUG** | `src/game/RunnerController.tsx:178-202`, `src/game/RunnerAI.tsx:86-91` | Teleports local runner cleanly to random bot; **but** if chosen bot is within `2.2m`, `RunnerAI.tsx:87` ignores the displacement and the bot stays unswapped. Not synced in MP. |
| 9 | `bubble` | **Sabun Köpüğü Kalkanı** | **PARTIAL / AUDIO BUG** | `src/store/gameStore.ts:1088-1097`, `src/game/SniperAI.tsx:179-189` | Absorbs 1 shot with 0 damage and pops shield, **but** `SniperAI.tsx:182-189` still spawns blood/headshot particles and plays `playHeadshotDing`/`playBodyHit` instead of bubble pop SFX. Not synced in MP. |
| 10 | `ghost` | **Hayalet Modu** | **PARTIAL / VISUAL TELL** | `src/game/RunnerAvatar.tsx:169-177, 275-289`, `src/game/SniperAI.tsx:73`, `src/game/RunnerController.tsx:306` | Sets body 92% transparent, silences footsteps, hides from Sniper AI. **Visual bug**: `HatAttachment` and `PlayerNameTag` (`RunnerAvatar.tsx:275, 283`) remain 100% opaque. Not synced in MP. |
| 11 | `playdead` | **Sahte Ölüm** | **WORKING** *(minor tell)* | `src/game/RunnerAvatar.tsx:198-199, 261, 283, 357`, `src/game/SniperAI.tsx:74`, `src/game/RunnerController.tsx:203-206, 267-274` | Plays death animation, rotates body hitbox horizontal, cancels on movement after 480ms grace, ignored by Sniper AI. Minor tell: `PlayerNameTag` + spinning stars stay visible. Not synced in MP. |
| 12 | `flashbang` | **Sniper Kör Etme** | **WORKING** *(Solo)* | `src/store/gameStore.ts:785-792`, `src/game/SniperAI.tsx:36-40`, `src/ui/ChaosAbilityHUD.tsx:48-79` | Blinds Sniper AI for 2.8s (clears lock + hides laser + blocks firing) and whiteout overlay exists for Sniper role. Not synced in MP. |
| 13 | `spring` | **Süper Yay** | **WORKING** | `src/game/RunnerController.tsx:170-177` | Launches Rapier rigid body with `vy = 12.8` (~2.46x normal jump) + `11 m/s` forward impulse + spring SFX. |
| 14 | `confetti` | **Konfeti Sis Bombası** | **WORKING** *(Solo)* | `src/store/gameStore.ts:800-808`, `src/game/TacticalItems.tsx:122-170`, `src/game/SniperAI.tsx:99-102, 145` | Spawns 6s colorful smoke with `userData={{ isSmoke: true }}` that blocks Sniper AI sightline & laser. Missing `socketClient.sendSmoke(pos)` for MP. |
| 15 | `bandage` | **Acil Bandaj** | **WORKING** | `src/store/gameStore.ts:793-799` | Heals wounded runner (`hp: 1 -> 2`) or grants 3s speed boost (`sugarUntil`) when already at full HP. |
| 16 | `popupbox` | **Taşınabilir Siper** | **WORKING** *(Solo)* | `src/store/gameStore.ts:838-858`, `src/game/ChaosEntities.tsx:69-90`, `src/game/SniperAI.tsx:103, 145`, `src/game/RunnerAI.tsx:53` | Spawns 8s / 2-HP cover box with Rapier `CuboidCollider` and `userData={{ isCover: true, popupBoxId }}`; blocks Sniper AI sightline & laser, avoided by bots, breakable by human Sniper. Not synced in MP. |

---

### C. Giant Table Sumo Abilities (5)

| # | Ability ID | Display Name | Status | Exact `file:line` | Root Cause / Verification Notes |
|---|---|---|---|---|---|
| 17 | `iron_body` | **Ağır Siklet (Demir Mod)** | **WORKING** | `src/modes/sumo/SumoScene.tsx:452-466, 501, 504, 808, 910-916`, `src/modes/PartyHumanAvatar.tsx:340-345` | 4s heavy mode: `0.24x` KB received, `1.2x` punch, `1.4x` dash, `4x` body-collision mass, metallic chrome shader. |
| 18 | `gold_belt` | **Altın Kemer** | **WORKING** | `src/modes/sumo/SumoScene.tsx:502, 675-677, 808, 883`, `src/modes/PartyHumanAvatar.tsx:335-339` | 8s golden glow, `1.25x` punch/dash force (description says `%30`), `2x` ring-out points (`200` vs `100`). |
| 19 | `sumo_shockwave` | **Sumo Şok Dalgası** | **WORKING** | `src/modes/sumo/SumoScene.tsx:678-693` | Blasts all alive rivals within `5.2m` (desc says `6m`) with `24.5 * falloff` horiz + `7.2 * falloff` vert KB + slam SFX + shake + shockwave burst. |
| 20 | `giant_glove` | **Dev Eldiven** | **WORKING** | `src/modes/sumo/SumoScene.tsx:485, 500-506, 539-541, 694-696`, `src/modes/PartyHumanAvatar.tsx:430-438` | Arms `1.85x` giant glowing glove; `1.85x` KB, `3.2m` range, only consumed on hit. |
| 21 | `ice_trap` | **Kaygan Buz Tuzağı** | **PARTIAL / MINOR BOT GAP** | `src/modes/sumo/SumoScene.tsx:457, 590, 697-710, 774, 836` | Spawns 6s `2.6m` ice patch; rivals get `1.25x` KB + `0.65` ultra-low drag. Minor gap: bots ignore `onIce` for acceleration (`line 774` hardcoded `36`) and patch can hover over crumbled void holes. |

---

### D. Color & Symbol Drop Abilities (5)

| # | Ability ID | Display Name | Status | Exact `file:line` | Root Cause / Verification Notes |
|---|---|---|---|---|---|
| 22 | `tile_lock` | **Altın Kilit** | **WORKING** | `src/modes/colorDrop/ColorDropScene.tsx:296, 587-594, 821-830` | Locks tile under player (`locked = true`, golden emissive frame); `isTileSafe` protects it from dropping that wave. |
| 23 | `anti_push` | **Sarsılmaz Duruş** | **WORKING** | `src/modes/colorDrop/ColorDropScene.tsx:513-522, 595-597`, `src/modes/PartyHumanAvatar.tsx:346-349` | 4s cyan shield; blocks incoming shoves and recoil-bounces attacker back (`7.5` force) with shockwave VFX + slam SFX. |
| 24 | `hop_dash` | **Kısa Sıçrama** | **WORKING** | `src/modes/colorDrop/ColorDropScene.tsx:571, 598-604, 660` | `16.5` forward + `5.4` vertical leap with `hopUntil` speed-cap exemption and low `4.2` drag (~2-tile jump). |
| 25 | `power_shove` | **Süper İtme** | **WORKING** | `src/modes/colorDrop/ColorDropScene.tsx:502-503, 525-532, 605-607`, `src/modes/PartyHumanAvatar.tsx:428-438` | `15.0` shove force (vs `9.8`) + `3.2` vert + `420ms` stun, giant glove visual, only consumed on hit. |
| 26 | `glitch_pulse` | **Ekran Karıştırıcı** | **WORKING** | `src/modes/colorDrop/ColorDropScene.tsx:608-613, 637`, `src/modes/PartyHumanAvatar.tsx:350-353` | Applies `1.8s` glitch to all alive bots, slowing speed from `6.4` to `3.5 m/s` with purple emissive glow. |

---

### E. Crown Chase Abilities (4)

| # | Ability ID | Display Name | Status | Exact `file:line` | Root Cause / Verification Notes |
|---|---|---|---|---|---|
| 27 | `turbo_sprint` | **Süper Depar** | **WORKING** | `src/modes/crown/CrownScene.tsx:605, 859-863, 973` | 3s `+45%` speed boost + metallic shimmer + confetti burst. |
| 28 | `crown_magnet` | **Taç Mıknatısı** | **WORKING** | `src/modes/crown/CrownScene.tsx:897-935, 1189-1213` | Pulls loose Crown within `9.5m` (`16.5` horiz + `6.2` vert), OR lunges directly at Crown holder (`18.0` horiz + dash steal). Refunds CD to `0.8s` if out of range or already holding. |
| 29 | `shock_push` | **Şok İtme** | **WORKING** | `src/modes/crown/CrownScene.tsx:874-896` | Blasts rivals within `5.2m` (`dy < 2.2m`) with `15.2 * (1 - d/6.5)` KB + `5.5` vert + direct Crown steal. |
| 30 | `sky_leap` | **Yüksek Sıçrama** | **WORKING** | `src/modes/crown/CrownScene.tsx:864-873` | Instant `vy = 16.2` + `4.8` forward boost — clears `2.6m` Tier-2 dais/ramparts without trampolines. |

---

## Exact Code Fixes Required (Priority Order)

### Fix 1 — `thermal_pulse` (X-Ray) & Base `[T]` Thermal (S1-Critical)
1. **`src/store/gameStore.ts:229, 727-734, 1055-1062`**:
   - Replace `thermalActive: boolean` + uncancelled `setTimeout` with timestamp fields `thermalUntil: number` and `xrayPulseUntil: number` (evaluated in `tickMatch` or `performance.now()`).
   - `thermal_pulse` sets `xrayPulseUntil: now + 3500` (and `thermalActive: true`), whereas base `[T]` sets `thermalUntil: now + 3000`.
2. **`src/game/RunnerAI.tsx:114-116`**:
   - Remove instant 0ms prone drop for all bots! Give each bot a `thermalReactTimer` (1.4s–2.6s delay, and only ~40% of bots drop prone) so Sniper actually sees moving targets during base Thermal, AND bots do NOT evade Chaos `xrayPulseUntil`.
3. **`src/game/RunnerAvatar.tsx:136-142, 388-404`**:
   - Show silhouette when `(xrayPulseUntil > now) || (thermalActive && runner.stance !== 'prone')` (so Chaos X-Ray reveals **even prone** runners!).
   - Replace `<meshStandardMaterial>` on lines 392-401 with unlit `<meshBasicMaterial color="#ff2a2a" transparent opacity={0.78} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />` + add a bright head sphere so the X-Ray silhouette is unmistakably readable through every wall on every map!

### Fix 2 — `clones` (Gölge Klonlama) (S1-Critical)
1. **`src/game/ChaosEntities.tsx:9-24`**:
   - Export a lightweight `liveClonePositions: Map<string, [number, number, number]>` updated in `RunningClone`'s `useFrame` (cleaned up on unmount).
2. **`src/game/SniperAI.tsx:68-120, 145, 171-198`**:
   - Include active `store.clones` (using `liveClonePositions.get(c.id)`) in `SniperAI`'s target scan (prioritizing clones when visible so the ability reliably baits a Sniper AI shot!).
   - Add `ud.cloneId` to line 145 laser raycast, and when `SniperAI` fires at a clone, call `store.damageClone(targetCloneId)` + confetti burst + pop SFX!

### Fix 3 — `ant` (Karınca Modu) (S1-Critical)
1. **`src/game/SniperAI.tsx:80, 125-127, 163, 179`**:
   - Check `const isMini = Boolean(r.miniUntil && r.miniUntil > nowMs);`.
   - Slow Sniper AI lock-on (`dt * 0.55`), widen shot spread (`isMini ? 0.85 : 0.28`), and shrink hit radius (`isMini ? 0.38 : 0.85`) when firing at an Ant-mode runner!

### Fix 4 — `shockwave` (Şok Dalgası) & `swap` Bot Sync (S2-High)
1. **`src/game/SniperController.tsx:284-292`**:
   - Change `if (d < 4.2 && d > 0.01)` to `if (d < 4.5)` with fallback dir `(0, 1)` when `d <= 0.01`, increase push to `(4.5 - d) * 1.15`, and tag `displacedAt: performance.now()` on `RunnerState`.
2. **`src/game/RunnerAI.tsx:86-91`**:
   - Track `lastDisplacedAt` on `BotBrain`; whenever `r.displacedAt && r.displacedAt !== brain.lastDisplacedAt`, immediately sync `brain.pos.set(r.position[0], 0, r.position[2])` regardless of distance (fixes both `shockwave` AND close-range `swap`!).

### Fix 5 — `freeze_shot` Consumption + HUD Indicator (S2-High)
1. **`src/game/SniperController.tsx:181-185, 226-236`**:
   - Only set `sniperFreezeShotArmed: false` when a runner is actually hit (or add a 10s expiry timestamp matching `abilities.ts:201`).
   - Show an `ICE ARMED` / `SHOCK ARMED` badge under the crosshair in `src/ui/HUD.tsx`.

### Fix 6 — Minor Polish Fixes
- `src/game/RunnerController.tsx:61`: Change Sugar Rush multiplier `1.4` → `1.75` (or update description to `+40%`).
- `src/game/SniperAI.tsx:181-189`: Check `hadBubble` before emitting blood/headshot particles & SFX; play `'pop'` on shield absorb.
- `src/game/RunnerAvatar.tsx:275, 283`: Hide `HatAttachment` and `PlayerNameTag` when `isGhost` (and hide `PlayerNameTag` when `isPlayDead`).
- `src/modes/sumo/SumoScene.tsx:774`: Multiply bot acceleration by `0.35` when `botOnIce`.
- `src/net/socketClient.ts`: Add `chaos:ability` broadcast event for Multiplayer parity across all 16 Sniper's Gate abilities.
