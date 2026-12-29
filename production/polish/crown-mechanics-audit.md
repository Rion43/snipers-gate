# Taç Kapmaca & Sumo Gameplay Mechanics Audit

**Scope:** `src/modes/crown/CrownScene.tsx`, `src/modes/crown/crownArena.ts`, `src/modes/crown/crownStore.ts`, `src/modes/sumo/SumoScene.tsx`  
**Priority Scale:** **P0** (game-breaking / unfair / directly contradicts controls or mechanic), **P1** (major snag / exploit / broken AI), **P2** (feel / polish / minor mismatch)

---

## P0 — Critical Fixes

### 1. Sumo Right-Click Camera Drag Hijacked by Dash (`SumoScene.tsx:289-297`)
- **Bug:** Left-clicking to punch engages Pointer Lock (`SumoScene.tsx:282-284`). Once locked, right-click (`e.button === 2`) executes `sumoInputs.dashRequested = true` instead of dragging the camera (`SumoScene.tsx:291-293`), which can launch players off the crumbling Dohyo when trying to rotate the camera.
- **Fix:** Match `CrownScene.tsx:681-685` — remove the pointer-lock dash branch so right-click always sets `draggingCamRef.current = true` and updates `lastMouseRef.current`. Keep Dash on `Shift` + mobile touch button.

### 2. Ramp Underside & Side-Face Clipping + Teleport Pop (`crownArena.ts:195-240`, `CrownScene.tsx:1204-1235`)
- **Bug:** `getCeilingHeightAt` (`crownArena.ts:195-206`) and `resolveElevationSlide` (`crownArena.ts:212-240`) only check `PLATFORMS`, ignoring all 8 `RAMPS` (`crownArena.ts:101-113`). Players walking out of the central vaulted underpass along N/S/E/W or walking into the high side of any ramp clip straight through the ramp mesh; once `evalRampY <= feetY + 0.62`, they abruptly snap/teleport onto the ramp surface. Jumping under a ramp passes right through it.
- **Fix:**
  1. In `resolveElevationSlide`, treat `RAMPS` as solid side-blockers whenever `(tx, tz)` is within the ramp AABB (with small side margin) and `evalRampY(r, tx, tz) - feetY > STEP_HEIGHT` (or if `feetY + PLAYER_HEIGHT > evalRampY(r, tx, tz) - 0.30`).
  2. In `getCeilingHeightAt`, include ramp undersides (`ry - 0.30`) when `ry - 0.30 >= currentY + 0.5`.

### 3. Trampoline Head-Bonk on Watchtowers & Broken Rampart Bounce Pads (`crownArena.ts:119-129`, `CrownScene.tsx:1218-1251`)
- **Bug A (Watchtower Head-Bonk):** Courtyard trampolines (`tramp-nw/ne/sw/se` at `(±10.8, 0, ±10.8)`, `radius = 1.65`) launch toward watchtowers (`|x|, |z| >= 12.4`, `bottomY = 4.95`). Stepping on the outer half of a pad OR holding movement forward toward the tower puts the player past `12.4` at `t ≈ 0.21s` (`y ≈ 3.2m`, head at `4.95m`), triggering `getCeilingHeightAt` (`CrownScene.tsx:1219-1223`), zeroing `vy`, and dropping them back to the courtyard.
- **Bug B (Rampart Bounce Pads Land in Empty Courtyard):** `bounce-w` / `bounce-e` (`crownArena.ts:127-128`) sit at `(±16.0, 2.6, 0.0)` with `vx = ±6.5, vz = 0, vy = 14.8`. With air drag `1.3` (`CrownScene.tsx:1197`), horizontal travel over `t = 1.14s` is only `3.86m`, landing at `x = ±12.14, z = 0` — empty courtyard floor (Throne Dais is `|x| <= 3.8`, Sky-Bridges are `|z| >= 12.4`). Bots on Tier 2 also route to these pads trying to reach Tier 3 (`CrownScene.tsx:1104-1117`) and dump themselves onto the courtyard.
- **Fix:**
  1. Move courtyard trampolines slightly inward to `(±10.0, 0, ±10.0)` (or give `vy = 19.2`, `vx/vz = ±4.8`) and skip `tower-*` ceiling clamp during the first `0.45s` of a trampoline launch (`trampolineCdUntil > now`).
  2. Retune `bounce-w/e` to actually land on the Throne Dais (`vx = ±15.5, vy = 13.5` from `±16.0` -> lands near `±4.0` at `y = 2.6`) OR reposition them near `z = ±11.5` aiming onto the Tier-3 Sky-Bridges (`y = 5.4`).

### 4. `crown_magnet` Broken/Wasted with Direct Steals (`CrownScene.tsx:892-923, 1029-1035`)
- **Bug A (Wasted 10s Cooldown):** `nextAbCd = cs.localAbility.cooldown` (`CrownScene.tsx:1032`) runs unconditionally before `triggerAbility`. Pressing `crown_magnet` while holding the Crown does nothing and burns 10s CD; pressing when loose > 8.5m away prints `TAÇ ÇOK UZAKTA!` and still burns 10s CD.
- **Bug B (Held-Crown Lunge Fails to Steal):** Since steals are direct, the Crown is `held` ~98% of the match. The held-branch lunge (`CrownScene.tsx:908-922`) only lasts `220ms` at `16.2 m/s` (`~3.05m` travel — too short to close gap for dash-steal), never rotates `caster.yaw` toward the holder, never sets `caster.grounded = false`, and only applies `vy = 4.6` (cannot reach a holder on a higher tier).
- **Bug C (Loose-Crown Pull Overshoots / Fails Vertically):** `vx/vz = 16.5` overshoots close-range pickups and `vy = 6.2` (`0.8m` apex) cannot pull the Crown up from Tier 1 to Tier 2.
- **Fix:**
  1. Have `triggerAbility` return `boolean` (only apply `nextAbCd` if activated), or grant a brief speed/shield burst if cast while holding the Crown.
  2. For held-crown lunge: face holder (`caster.yaw = Math.atan2(dx, dz)`), set `grounded = false`, extend `dashUntil = now + 340` at `19.5 m/s` (or instant magnetic pull-in if `d < 6.5m` & same tier), and scale `vy` upward when `h.y > caster.y + 0.8`.
  3. For loose-crown pull: scale horizontal velocity by `Math.min(16.5, d * 3.2)` and add `vy` proportional to `Math.max(0, caster.y - nextCrown.y)`.

---

## P1 — Major Gameplay Snags & Exploits

### 5. Horizontal Freeze Snag on Crate Parkour & Hedge Margins (`crownArena.ts:212-240`, `CrownScene.tsx:1255-1274`)
- **Bug:** `resolveElevationSlide` checks `isBlockedSolid` with a `0.35m` margin around crates/hedges. On `crate-n1` (`z: -13.6..-12.0, y: 1.25`), `crate-n2` (`z: -14.8..-13.4, y: 2.05`) extends its `0.35m` block zone to `z = -13.05`. Landing on the back edge of `crate-n1` (or getting pushed into any hedge/crate margin by fighter separation at `CrownScene.tsx:1255-1274`, which runs *after* collision) makes `isBlockedSolid` true for BOTH axes, locking horizontal movement completely until the player jumps.
- **Fix:**
  1. In `resolveElevationSlide`, if the entity is already inside a solid box's margin, allow movement that increases distance from the box center (or push out along shortest penetration axis).
  2. Run `resolveArenaBoundsAndPillars` (and solid pushout) *after* fighter-to-fighter separation (`CrownScene.tsx:1274`).

### 6. Uncapped Airborne Acceleration / Bunny-Hop Speed Exploit (`CrownScene.tsx:964-974`, `SumoScene.tsx:632-643`)
- **Bug:** Horizontal speed clamping only runs when `local.grounded` is true (`CrownScene.tsx:970`, `SumoScene.tsx:639`), while air acceleration (`32.4 m/s²` Crown, `25.9 m/s²` Sumo) vs. low air drag (`1.3` / `0.75`) yields `25–34 m/s` terminal air speed. Spamming jump while holding W lets players outrun Dash and `turbo_sprint`.
- **Fix:** While `!local.grounded && !inKb && local.dashUntil < now`, only apply air acceleration along components that don't push speed above `Math.max(maxSpd, curSpd)` (Quake/Source-style cap) or clamp added input velocity to `maxSpd`.

### 7. Bot AI Multi-Tier Routing Loops (`CrownScene.tsx:1102-1134`)
- **Bug:** `RAMP_ENTRIES` (`crownArena.ts:148-157`) mixes Throne Dais ramps (0..3) and Perimeter Rampart stairs (4..7). Bots pick the closest entry regardless of whether `goal` is on the Throne Dais or Ramparts, then switch directly to `goalX, goalZ` once within `1.8m` (`CrownScene.tsx:1129`), walking back off the wrong ramp.
- **Fix:** Split `THRONE_RAMP_ENTRIES` vs `RAMPART_STAIR_ENTRIES` and choose the set matching whether the target is near center (`Math.hypot(goalX, goalZ) < 6`) or perimeter.

---

## P2 — Polish & Feel Issues

- **Dash Impact Lacks Feedback (`CrownScene.tsx:1176-1195`):** Dash collisions on non-holders (or during `stealGraceUntil`) play no SFX, emit no hit particles, add no camera shake, and skip `hitStunUntil`.
- **Double Punch SFX on Steal (`CrownScene.tsx:805, 840`):** Punching the holder triggers `audioManager.playSfx('punch')` in `doPunch` (L840) AND again in `stealCrownDirect` (L805) on the same frame.
- **`shock_push` Polish (`crownStore.ts:37`, `CrownScene.tsx:882-889`):** Tooltip still says "tacı düşür" (drop crown) despite direct steal; also omits `t.hitStunUntil = now + 220` unlike `doPunch`.
- **`sky_leap` Under Ceiling (`CrownScene.tsx:859-868`):** Casting under Throne Dais / Ramparts / Sky-Bridges immediately zeros `vy` on ceiling hit and wastes the 7.5s cooldown.
- **Garden Hedge Cypress Trees (`CrownScene.tsx:233-237`):** Center cypress cones on the 4 jumpable hedge islands have no collision, so players clip through them when jumping onto hedges.
- **No Visual Cue for `stealGraceUntil` (`CrownScene.tsx:787, 797`):** 1.2s post-steal invulnerability has no shield/shimmer cue, making blocked steals look like missed hits.
- **Dead Crown Lock Fields (`crownStore.ts:98-101`, `CrownScene.tsx:1339-1340`):** `formerHolderId`/`attackerLockId` are never set under direct steals.
