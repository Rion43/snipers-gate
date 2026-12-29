# Level Design Audit — All 5 Sniper Maps + Sumo, ColorDrop & Crown

**Auditor:** Level Designer  
**Scope:** Classic (`MapScene.tsx`), ToyRoom (`ToyRoomMap.tsx`), Kitchen (`KitchenMap.tsx`), PoolParty (`PoolPartyMap.tsx`), CandyLand (`CandyLandMap.tsx`), Shared Sniper Data (`mapData.ts`, `gameStore.ts`, `RunnerAI.tsx`), Crown (`crownArena.ts`, `CrownScene.tsx`, `crownStore.ts`), Sumo (`SumoScene.tsx`, `crumblingArena.ts`, `sumoStore.ts`), ColorDrop (`ColorDropScene.tsx`, `colorDropStore.ts`).

---

## P0 — Critical Gameplay & Collision Bugs

### 1. Missing North Wall & Safe Gate Colliders on ALL 5 Sniper Maps (Out-of-Bounds / Walk-Through Closed Gate)
- **Classic (`src/game/MapScene.tsx:791-810`):** `wall-north-l` and `wall-north-r` leave a 10m center gap (`x: -5..+5`) at `z = -49.5`, and the sliding blast doors at `z = -48.2` have **no Rapier collider**. When the gate closes (`gateOpenRatio <= 0.08`), Runners can walk straight through the closed blast doors into the void.
- **ToyRoom (`src/game/ToyRoomMap.tsx:691-737`), Kitchen (`src/game/KitchenMap.tsx:567-617`), PoolParty (`src/game/PoolPartyMap.tsx:271-274, 456-483`), CandyLand (`src/game/CandyLandMap.tsx:213-216, 356-377`):** The entire North Wall, flanking towers/fridges/bookcases, and closing gate doors have **zero `<RigidBody>` / `<CuboidCollider>`**! Players can run past `z = -49` or around the sides (`|x| > 4.8`) straight through the back wall and fall off the floor.
- **Fix:** Add `<RigidBody type="fixed" colliders={false}>` with `<CuboidCollider>` to the North Wall (left/right of the 9.6m gate opening) on all 4 daylight maps, and add a kinematic/conditional `<CuboidCollider>` on the closing gate doors (active when `gateOpenRatio < 0.25`) across all 5 maps.

### 2. ColorDrop: Players & AI Bots Plummet Through Rising Tiles Between Waves
- **Location:** `src/modes/colorDrop/ColorDropScene.tsx:620-684` (`beginNextWave` sets `wavePhase = 'rising'`, `fallY = -4.2`).
- **Issue:** During the `0.98s` diagonal tile-rise animation, bots immediately sprint toward `safeTiles` and players can walk off their previous tile onto adjacent rising tiles where `tile.fallY <= -0.5` (`hasFloor === false`), falling to their death before the wave even starts.
- **Fix (`ColorDropScene.tsx:668`):** Treat rising tiles as solid ground:
  `const hasFloor = tile && tile.state !== 'falling' && (tile.state === 'rising' || tile.fallY > -0.5);`

### 3. CandyLand: Spawn Entrance Arch Clips Bunker & Trampoline 1 Clips Cover
- **`src/game/CandyLandMap.tsx:219`:** `candyParkEntrance` (`uniformHeight={11.5}`) at `[0, 0, 44]` clips directly through `kit-bread-basket` (`z = 43.0`) and `kit-spawn-flank-l/r` (`z = 43.0`) with no collider, visually obstructing spawn.
  - **Fix:** Move `candyParkEntrance` behind the spawn line to `position={[0, 0, 52.0]}`.
- **`src/game/CandyLandMap.tsx:345`:** `MarshmallowTrampoline` at `[-3.5, 0, 12]` (`r = 1.85` -> `x: -5.35..-1.65, z: 10.15..13.85`) overlaps `kit-fruit-m` (`[-0.8, 0.76, 10.5]`, `x: -2.8..+1.2, z: 8.7..12.3`) by `1.15m × 2.15m`. Players bouncing get slammed into the cupcake collider.
  - **Fix:** Relocate Trampoline 1 to `[-4.8, 0, 15.0]` (and update `RunnerController.tsx:230` to match `[-4.8, 15.0]`).
- **`src/game/CandyLandMap.tsx:78-99, 347-348`:** Both `RotatingCandyWheel`s (`[-5.2, 0, -21]`, `[5.2, 0, -24]`) float with no support stand, clip `-0.12m` into the floor (`y = 2.4 - 2.52`), block bullets (`userData.isCover = true`), yet have **no collider or AI AABB** so runners walk straight through them.
  - **Fix:** Add base pedestals, raise wheel center to `y = 2.65`, and wrap each wheel in a fixed `<RigidBody>` + add to `getObstacleAABBs`.

### 4. Crown Mode: Rampart Bounce Pads Fall 5.5m Short & Ramp Sides Have No Collision
- **`src/modes/crown/crownArena.ts:127-128`:** `bounce-w` / `bounce-e` (`x = ±16.0, vy = 14.8, vx = ±11.2`) experience airborne drag `fric = 1.3` (`CrownScene.tsx:1214`). Exact travel in `1.138s` is only `6.65m` -> lands at `x = ±9.35`, **5.55m short of the Throne Dais (`x = ±3.8`)** despite the comment claiming it launches onto the Throne.
  - **Fix:** Increase `vx` from `±11.2` to `±21.5` (lands cleanly at `x = ±3.2` on the Throne Dais).
- **`src/modes/crown/crownArena.ts:121-124`:** Courtyard Super-Trampolines (`vx/vz = ±4.6`) travel only `2.60m` per axis -> land at `±12.80`, barely `0.4m` inside Watchtower edge (`±12.4`). Stepping on the inner edge misses the tower entirely.
  - **Fix:** Increase `vx/vz` from `±4.6` to `±6.6` (lands at `±14.0`, dead-center of each `5m × 5m` tower).
- **`src/modes/crown/crownArena.ts:195-248`:** `RAMPS` are omitted from `resolveElevationSlide()` and `getCeilingHeightAt()`. Players on the courtyard (`y = 0`) can walk sideways straight through the `2.6m`-tall upper halves of all 8 ramps.
  - **Fix:** In `resolveElevationSlide()`, push out horizontally whenever a player enters a `RAMPS` AABB at a height `evalRampY(r, rx, rz) - feetY > STEP_HEIGHT`.

### 5. ToyRoom: Giant Bunk Bed & Left Ruler Ramp Clip Cover / Playable Lane
- **`src/game/ToyRoomMap.tsx:552-562`:** `toyBedBunk` (`uniformHeight={12.5}`) at `[11.8, 0, 24]` and `toyLamp` (`uniformHeight={11.0}`) at `[12.0, 0, 2]` sit inside `TOYROOM_BOUNDS.maxX = 12.8` with **no colliders**, visually overlapping `toy-drum` (`[7.6, 0.72, 18.0]`) while players/bots walk through them.
  - **Fix:** Push `toyBedBunk` flush to the east wall (`x = 12.8`, `uniformHeight={9.5}`, `z = 27.5`) and add a `<RigidBody>` + AABB, or recess it behind a wall alcove; move `toyLamp` to `[13.2, 0, 2]`.
- **`src/game/ToyRoomMap.tsx:664-677`:** Left yellow ruler ramp (`x: -12.3..-10.1, z: -21..-15`) clips directly into `toy-lego-bar2-l` (`x: -10.3..-5.3, z: -20.85..-19.55`).
  - **Fix:** Shift ruler ramps to `z = -15.5` with length `4.6` (or move `toy-lego-bar2-l` to `x = -7.2`) and add ramp footprints to `getObstacleAABBs`.

### 6. Kitchen: Breakable Cookie Tower (`crate-4`) Clips Into Rotating Lazy Susan & Pickup Buried in Stove
- **`src/store/gameStore.ts:368` vs `src/game/KitchenMap.tsx:77-88`:** `crate-4` at `[3.4, 0.9, -19]` (`x: 2.5..4.3, z: -19.9..-18.1`) is `3.26m` from the Lazy Susan center `[0, 0, -22]` (radius `3.75m`), clipping straight into the rotating wooden platter and spinning spice jars!
  - **Fix (`gameStore.ts:368`):** Move `crate-4` to `[4.8, 0.9, -17.5]`.
- **`src/store/gameStore.ts:387` vs `src/game/KitchenMap.tsx:528-535`:** `pick-decoy-2` at `[6, 0.5, -12]` sits inside the `kkStoveDecorated` visual (`fitBox = [4.6, 2.5, 3.6]` at `[8.2, 0, -13.0]` -> `x: 5.9..10.5, z: -14.8..-11.2`).
  - **Fix (`gameStore.ts:387`):** Move `pick-decoy-2` to `[5.0, 0.5, -11.5]`.

---

## P1 — Visual-vs-Collider Mismatches, Pass-Through Props & AI Pathing

### 7. Major Visual-vs-Collider Mismatches on Daylight Maps
| Map | Cover ID | Collider (`mapData.ts`) | Visual (`*Map.tsx`) | Impact & Fix |
|---|---|---|---|---|
| **Kitchen** | `kit-plates-l` | `[3.6, 2.3, 3.6]` (`:513`) | `fitBox [3.6, 1.4, 3.6]` (`:512`) | **0.9m invisible wall** above plates. Match `fitBox` height to `2.3` or lower collider to `1.4`. |
| **Kitchen** | `kit-spice-r` | `[4.2, 1.44, 1.6]` (`:520`) | `fitBox [4.6, 2.5, 3.6]` (`:530`) | **+1.06m tall, +2.0m deep** overhang — players walk through front/back 1m of stove. Set `fitBox={[4.2, 1.5, 1.7]}`. |
| **Kitchen** | `kit-mug-r` | `[2.8, 1.5, 2.6]` (`:522`) | `fitBox [3.0, 2.4, 3.0]` (`:486`) | **+0.9m taller** than collider. Set `fitBox={[2.8, 1.55, 2.6]}`. |
| **Kitchen** | `kit-bread-basket` | `[9.6, 2.8, 1.6]` (`:502`) | Two crates `11.2m × 2.8m` (`:427-428`) | **+1.6m wider, +1.2m deeper** than collider (same issue in PoolParty `:367-368` & CandyLand `:278-279`). Set crate positions `±2.4`, `fitBox={[4.8, 2.8, 1.7]}`. |
| **Kitchen** | `kit-choco-m` | `[5.2, 1.04, 1.6]` (`:515`) | `fitBox [5.8, 1.0, 2.8]` (`:517`) | **+1.2m deeper** pan. Set `fitBox={[5.2, 1.04, 1.7]}`. |
| **ToyRoom** | `toy-drum` | `[3.0, 1.44, 3.0]` (`:433`) | Panda `fitBox [3.2, 2.0, 3.2]` (`:607`) | **+0.56m taller** than collider. Set `fitBox={[3.0, 1.5, 3.0]}`. |
| **CandyLand** | `kit-cereal-l` | `[4.2, 3.6, 1.6]` (`:505`) | Shelf `fitBox [3.8, 3.3, 3.4]` (`:292`) | **+1.8m deeper** than collider. Set `fitBox={[4.2, 3.5, 1.7]}`. |
| **Crown** | `crate-n2/s2/w2/e2` | `1.6m × 2.05m × 1.4m` (`:70-76`) | `uniformHeight={2.05}` (`:358`) | Cube is `2.05m` wide/deep, clipping `0.65m` into step-1 crate & rampart. Use `fitBox={[1.6, 2.05, 1.4]}`. |

### 8. Pass-Through Props Missing Colliders / AI AABBs
- **Classic (`MapScene.tsx:27-36, 537-546`):** 8 Oil Barrels (`uniformHeight={1.15}`) block bullets (`userData.isCover = true`) but have **no Rapier collider or AI AABB**. Also West Loading Dock Ledge (`MapScene.tsx:566`, `x = -24.2`, width `2.0` -> extends to `-23.2` inside `minX = -23.6`) has no collider.
  - **Fix:** Add `<RigidBody>` + `CuboidCollider` to barrels (and add to `getObstacleAABBs`), and tighten `MAP_BOUNDS.minX` to `-23.0`.
- **Crown (`CrownScene.tsx:242-246, 501-511, 533-542`):**
  1. 4 Cypress Trees at the center of walkable Garden Hedge Islands (`[±7.6, 2.35, ±7.6]`) have **no collider** — players walk right through them. Move trees to outer corners or add `r = 0.55` entries to `CASTLE_PILLARS` (`minY: 1.1, maxY: 5.5`).
  2. 16 Watchtower Pavilion Pillars (`y = 5.4..9.4`) and Tier-3 Sky-Bridge outer railings have **no colliders**. Add pillar circles (`r = 0.25, minY: 5.4, maxY: 9.4`) to `CASTLE_PILLARS`.
- **Kitchen (`KitchenMap.tsx:80-102, 130-149, 392-410, 550-553`):**
  - 3 of 6 jars on the Lazy Susan have no colliders, and the Lazy Susan itself is missing from `getObstacleAABBs` (bots walk straight through it).
  - Decorative Burger (`[-8.6, 0, 22]`), Croissant (`[8.5, 0, 26]`), Coffee Machine (`[-11.5, 0, 12]`), 7 Condiment Jars (`x = 12.4`), and 8 Sugar Cubes (`z = -36.5..-43.5`, two of which clip into `kit-sugar-l/r`) have no colliders.
- **PoolParty (`PoolPartyMap.tsx:353-358, 447-448`):** Water Fountains (`[-5.5, 0, -20]`, `[5.5, 0, -24]`) are missing from `getObstacleAABBs` (bots walk through them); 10 `poolPlant` (`x = ±12.6`) and 2 `poolSpeaker` (`[±12.2, 0, 40]`, choking flank exit) have no colliders.
- **CandyLand (`CandyLandMap.tsx:240-241`):** 8 `candyBench` (`x = ±12.8`) protrude into playable width with no colliders.
- **ToyRoom (`ToyRoomMap.tsx:99-128`):** Kinematic Steam Train is invisible to `RunnerAI.tsx` (`getObstacleAABBs`), so bots walk straight through the moving train.

### 9. RunnerAI Hardcoded Classic Map Width (`-23.0..+23.0`) on Narrow Maps (`-12.8..+12.8`)
- **Location:** `src/game/RunnerAI.tsx:167-168`
- **Issue:** `clearLeft > -23.0 && (clearRight >= 23.0 || ...)` assumes Classic's `52m` width on all 5 maps. On ToyRoom, Kitchen, PoolParty, and CandyLand (`bounds.minX = -12.8, bounds.maxX = 12.8`), bots detour *into* the side walls and stall until `stuckTimer` fires.
- **Fix (`RunnerAI.tsx:167-168`):** Replace `-23.0` / `23.0` with `bounds.minX + 0.6` / `bounds.maxX - 0.6`.

---

## P2 — Sightlines, Unfair Sniper/Runner Geometry & Visual Polish

### 10. Classic Map: Unusable Final Staging Cover & Exposed Right-Lane Pipes
- **`src/game/mapData.ts:130-131` (`final-low-l/r` at `z = -36`, height `1.36m`):** From Sniper eye (`y = 15.8, z = -45.65`, `dz = 9.65m`), sightline slope is `-1.496`, hitting the floor just `0.91m` behind the barrier (`0.46m` behind its back face) — narrower than a player capsule! Bots pausing at `z = -33.2` (`mapData.ts:382, 414`) are 100% exposed.
  - **Fix:** Raise `final-low-l/r` height from `1.36m` to `2.1m` (`position: [±6.5, 1.05, -36]`) and move bot pause waypoints to `z = -34.6`.
- **`src/game/mapData.ts:125-126` (`right-pipe-2` `h = 0.96m`, `right-pipe-3` `h = 1.04m`):** At `1m` behind `right-pipe-3`, the sniper sightline drops to `y = 0.39m` (exposing crouching AND prone runners!). Bot waypoints (`:410, :412`) pause `2.2m` behind them in the open.
  - **Fix:** Increase `right-pipe-2` and `right-pipe-3` height to `1.45m` (`position.y = 0.725`) so crouching runners are actually protected.

### 11. Spawn-Kill Sniper Slits on ToyRoom, Kitchen, PoolParty & CandyLand
- **Location:** `src/game/mapData.ts:423-425` (ToyRoom) and `502-504` (Kitchen/Pool/Candy).
- **Issue:** `2.5m` gaps at `x = ±4.8..±7.3` between center spawn bunker (`width = 9.6`) and flank bunkers (`x = ±9.6, width = 4.6`) align directly with Sniper Solo bot spawn slots `x = ±6.9` (`gameStore.ts:408`), allowing instant spawn-kills before bots move.
- **Fix:** Widen center spawn bunker to `width = 11.4` (`x: -5.7..+5.7`) or shift flank bunkers inward to `x = ±8.6` (`width = 5.2`), leaving tight `1.3m` angled exit slits that don't expose spawn slots.

### 12. Floating Background Props in Sumo & ColorDrop + Obstructed Locked Tile
- **Sumo (`src/modes/sumo/SumoScene.tsx:188-189`):** Two `poolSpeaker` props at `[±5.2, -1.5, 1.2]` inside the trophy group (`[0, 1.2, -19.5]`) float at `y = -0.3` in the dark void with no pedestals. Add cylindrical speaker pedestals beneath them.
- **ColorDrop (`src/modes/colorDrop/ColorDropScene.tsx:772-775`):** `arenaColumn` and `poolSpeaker` props float in the pit with no studio stage deck beneath them; add a dark studio perimeter catwalk/riser.
- **ColorDrop (`src/modes/colorDrop/ColorDropScene.tsx:825-830`):** `Altın Kilit` (`t.locked`) renders a solid gold box over the entire top face of the tile, hiding its color and symbol. Replace with a hollow gold perimeter frame (`4` thin edge bars).
