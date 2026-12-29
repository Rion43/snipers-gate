# Sniper Runner Maps — Exhaustive Visual & Spatial Clipping Audit

**Scope:** All 5 Sniper Runner maps (`ToyRoomMap.tsx`, `KitchenMap.tsx`, `PoolPartyMap.tsx`, `CandyLandMap.tsx`, `MapScene.tsx`) plus shared tactical data (`mapData.ts`, `gameStore.ts`).
**Audit Criteria:** (1) Wall embedding/poke-through, (2) Floating props & cover/prop overlaps, (3) Bottlenecks, spawn geometry, and Sniper sightline/collider mismatches.
**Root Cause Pattern:** Most wall-clipping bugs stem from using `NormalizedModel` with large `uniformHeight` values (e.g., `8.6m–20m`) near room boundaries without bounding X/Z extents via `fitBox`.

---

## Severity Legend
- **P0 (Critical):** Severe wall poke-through, blocked lane/waypoint, unreachable pickup, or broken physics collider.
- **P1 (Major):** Visible floating structure, prop-inside-cover overlap, or spawn exit bottleneck.
- **P2 (Minor):** Small visual clip, subtle float (<10cm), or minor crack/snag.

---

## 1. Cross-Map Shared Issues (`src/store/gameStore.ts`, `src/game/mapData.ts`)

| Sev | File:Line | Issue | Exact Fix |
|---|---|---|---|
| **P0** | `src/store/gameStore.ts:387` | `pick-decoy-2` at `[2.2, 0.5, -12]` is **embedded directly inside `kit-mid-1`** (`[1.5, 0.74, -11.5]`, X:`-0.4..3.4`, Z:`-12.3..-10.7`) on **Kitchen, Pool, and Candy**, AND sits **directly on Train Track 1 (`z = -12`)** in **ToyRoom**. | Change to `position: [4.2, 0.5, -10.0]` (clear of `kit-mid-1`, `kit-spice-r`, and ToyRoom Track 1). |
| **P2** | `src/store/gameStore.ts:388` | `pick-smoke-3` at `[0, 0.5, -26]` is only `0.25m` from Kitchen's rotating Lazy Susan edge (`z = -25.75`). | Change to `position: [0, 0.5, -27.2]`. |
| **P2** | `src/game/mapData.ts:439` | Comment claims Train Track 1 is at `z = -15`, but `ToyRoomMap.tsx:51,82` places Track 1 at `z = -12`. | Update comment to `z=-12 & z=-24` to prevent future cover placement drift. |

---

## 2. Toy Room (`src/game/ToyRoomMap.tsx`)
*Room inner faces: West/East walls `x = ±14.0` (wainscoting `±13.83`), South wall `z = +50.5`, North wall `z = -49.3`, Ceiling `y = 19.6`.*

| Sev | File:Line | Issue | Exact Fix |
|---|---|---|---|
| **P0** | `src/game/ToyRoomMap.tsx:552-557` | **Bunk Bed (`toyBedBunk`) embeds into East Wall AND blocks right lane:** `uniformHeight={8.6}` at `position={[11.2, 0, 30.5]}` gives half-width `~2.6–5.0m` → extends past `x = 14.0` into wall, overlaps `toy-rubik-r` (`maxX = 9.35`), and sits directly on `TOYROOM_WAYPOINTS.right[2]` (`[10.8, 0, 32.0]`). | Replace with `fitBox={[3.2, 6.2, 6.8]} groundAligned position={[12.1, 0, 26.0]} rotation={[0, -Math.PI / 2, 0]}` (spans `x = 10.5..13.7 < 13.83`, clear of `toy-rubik-r` and `toy-drum`). |
| **P0** | `src/game/ToyRoomMap.tsx:699-700` | **Giant Bookcases (`toyBookcase` ×2) embed into side walls AND poke through North Wall:** `uniformHeight={17.5}` at `[±10.2, 0, 0.2]` (group `z = -48.5`) reaches `x = ±15.4` (1.4m into West/East walls) and local `z = -2.4` (1.6m through North Wall inner face `-0.8`). | Replace both with `fitBox={[7.2, 17.0, 2.6]} groundAligned position={[±10.1, 0, 0.6]}` (X: `±6.5..±13.7`, local Z: `-0.7..+1.9`). |
| **P1** | `src/game/ToyRoomMap.tsx:558-562` | **Floor Lamp (`toyLamp`) embeds into East Wall:** `uniformHeight={9.5}` at `[12.2, 0, 2]` has shade radius `~2.2m` → pokes into East Wall (`14.0`) and narrows right lane. | Replace with `fitBox={[2.4, 7.5, 2.4]} groundAligned position={[12.4, 0, 2.0]}` (X: `11.2..13.6`). |
| **P1** | `src/game/ToyRoomMap.tsx:664-677` | **Ruler Ramps overlap cover & float unsupported:** Left ramp (`x: -12.3..-10.1, z: -21..-15`) overlaps `toy-lego-bar2-l` (`minX = -10.3`) by `0.2m`; right ramp leaves an impassable `0.1m` crack next to `toy-lego-bar2-r` (`maxX = 10.0`); high end floats at `y = 1.26m` with no support block. | Narrow ramps to `args={[1.8, 0.16, 5.4]}`, move to `x = ±12.2, z = -16.8` (Z: `-19.5..-14.1`, clear of `bar2` at `z = -20.2`), and add a wooden support block under the high end. |
| **P1** | `src/game/ToyRoomMap.tsx:206-245` | **Instanced Dominoes, Lego Bricks & Crayons clip inside covers:** Dominoes overlap `toy-books` (`-1.8, 12.4`) and `toy-pillow` (`6.4, 7.2`); Lego bricks overlap `toy-firetruck` (`z = 19.5`) and `toy-lego-bar-l/r` (`z = -9.0`); Crayons (`z = 3.6..4.3`, `x = -8.5..8.55`) run straight through `toy-crayons-l` and `toy-pillow`. | Move crayons to `z = 1.6..2.2` (`x = -5.5..+4.0`), clamp dominoes to open mid floor (`z = 24..27` & `-4..-5`), and tuck scattered Lego bricks to `x = ±12.8` outside cover Z bands. |
| **P2** | `src/game/ToyRoomMap.tsx:545-546` | **Wall shelf props (`toyBooks`, `toyPanda`) clip East Wall:** Placed at shelf center `x = 13.3` with `uniformHeight={1.5..1.6}` → back edge reaches `14.05 > 14.0`. | Shift both child props to local `x = -0.18` (world `x = 13.12`). |

---

## 3. Kitchen Counter (`src/game/KitchenMap.tsx`)
*Room inner faces: West/East walls `x = ±14.0` (wainscoting `±13.83`), South wall `z = +52.5`, North wall `z = -51.3`, Ceiling `y = 20.0`.*

| Sev | File:Line | Issue | Exact Fix |
|---|---|---|---|
| **P0** | `src/game/KitchenMap.tsx:575-576` | **Giant Refrigerators (`kkFridgeDecorated` ×2) severely embed into Side & North Walls:** `uniformHeight={18.5}` at `[±10.4, 0, 0.4]` (group `z = -50.5`) reaches `x = ±15.2` (1.2m into side walls), local `z = -3.8` (3.0m through North Wall `-0.8`), and juts onto the Safe Gate pad. | Replace both with `fitBox={[6.8, 18.0, 3.6]} groundAligned position={[±10.3, 0, 1.1]}` (X: `±6.9..±13.7`, local Z: `-0.7..+2.9`). |
| **P0** | `src/game/KitchenMap.tsx:579` | **Extractor Hood (`kkExtractorHood`) pokes 2.6m through Ceiling AND through North Wall:** `uniformHeight={5.2}` at `[0, 17.4, -0.2]` spans `y = 17.4..22.6` (ceiling is `20.0`) and local `z = -2.2` (wall `-0.8`). | Replace with `fitBox={[9.0, 3.8, 3.0]} groundAligned position={[0, 16.1, 0.8]}` (Y: `16.1..19.9`, local Z: `-0.7..+2.3`). |
| **P0** | `src/game/KitchenMap.tsx:305-310` | **Hanging Wall Cabinets (`kkCabinet` ×4) embed into West Wall:** `uniformHeight={7.8}` at `x = -12.1` (only `1.9m` from West Wall `-14.0`) extends past `-14.5`. | Replace with `fitBox={[2.8, 7.2, 7.8]} groundAligned position={[-12.5, 10.6, cz]}` (X: `-13.9..-11.1`). |
| **P0** | `src/game/KitchenMap.tsx:585-586` | **Microwave & Oven on Sniper Shelf poke through North Wall & overlap fridges:** `uniformHeight={3.2}` at `[±5.4, 14.2, -0.4]` reaches local `z = -1.8` (wall `-0.8`) and `x = ±7.4` (into fridges). | Replace with `fitBox={[2.6, 2.4, 2.2]} groundAligned position={[±4.8, 14.18, 0.4]}`. |
| **P0** | `src/game/KitchenMap.tsx:549` | **Decorative `kkBurger` blocks left-lane bot waypoint:** Solid trimesh at `[-8.6, 0, 22]` sits directly on `KITCHEN_WAYPOINTS.left[3]` (`[-7.4, 0, 22.0]`) behind `kit-toaster-l`. | Move to `position={[-11.6, 0, 24.5]}`. |
| **P1** | `src/game/KitchenMap.tsx:381-387` | **East Wall Shelves (`kkShelfDecorated` ×2) clip East Wall:** `uniformHeight={3.6}` at `x = 13.2` (0.8m from wall `14.0`) has half-depth `~1.1m`. | Replace with `fitBox={[1.4, 3.6, 4.8]} groundAligned position={[13.1, 8.2, sz]}`. |
| **P1** | `src/game/KitchenMap.tsx:130-141` | **5 of 8 Instanced Sugar Cubes embedded inside `kit-sugar-l/r` + odd cubes float 8cm:** `[-4.8,-39]`, `[-3.4,-39.2]`, `[-4.1,-38.8]` clip `kit-sugar-l`; `[5.2,-40.5]`, `[6.3,-40.1]` clip `kit-sugar-r`; `y = 0.45 + (i % 2) * 0.08` floats odd cubes. | Set `y = 0.45` for all cubes and move coordinates to open killzone spots (`[-2.2,-39.2]`, `[-7.8,-39.0]`, `[2.2,-40.2]`, `[8.0,-39.8]`, `[0.4,-36.5]`, `[-1.2,-42.0]`, `[2.6,-43.5]`, `[-3.0,-43.0]`). |
| **P1** | `src/game/KitchenMap.tsx:424-427` | **Narrow `1.7m` spawn exit bottleneck:** `kit-bread-basket` sub-crates (`±3.0`, `fitBox` width `5.2` → `±5.6`) vs `kit-spawn-flank-l/r` (`±7.3`). | Tighten sub-crates to `position={[±2.35, 0, 0]}` and `fitBox={[4.5, 2.7, 2.4]}` (opens exit lanes to `2.7m`). |
| **P1** | `src/game/KitchenMap.tsx:500-503` | **`kit-butter-r` burger & knife float above cutting board:** `kkBurger` (`y=0.35`) and `kkKnife` (`y=0.42`, missing `groundAligned`) hover above the thin `kkCuttingBoard`. | Lower to `kkBurger` `position={[-0.8, 0.18, 0]}` and `kkKnife` `groundAligned position={[1.1, 0.18, 0.2]}`. |
| **P2** | `src/game/KitchenMap.tsx:526-532` | **`kit-spice-r` height/depth mismatch:** Rendered at `fitBox={[4.6, 2.5, 3.6]}` vs `KITCHEN_COVERS` crouch cover spec `[4.2, 1.44, 1.6]`. | Change to `fitBox={[4.2, 1.5, 2.0]}` so visual height matches crouch cover & AI AABB. |
| **P2** | `src/game/KitchenMap.tsx:405-406` | **Right-edge condiments (`x = 12.4`, `uniformHeight = 2.5`)** crowd the right lane at `z = -12`. | Move to `position={[12.9, 0, sz]}` with `uniformHeight={2.0}`. |

---

## 4. Pool Party (`src/game/PoolPartyMap.tsx`)
*Deck: `x = ±14.0` (curbs `±14.45`, guardrails inner face `±13.8`), Pools `x = ±14.0..±27.0` at `y = -0.18`, Outer Resort Walls `x = ±27.5` (inner `±26.7`, height `13m`), South wall `z = +55`, North wall `z = -54.5`.*

| Sev | File:Line | Issue | Exact Fix |
|---|---|---|---|
| **P0** | `src/game/PoolPartyMap.tsx:278-295` | **Resort Villas (`poolVillaA/D/G` ×6) poke 4–5m through Outer Walls, float over pool water & collide with boats/buoys:** `uniformHeight={16}` at `x = ±24.5` (only `2.2m` from wall `±26.7`) has half-extent `~7–9m` → penetrates walls (`±27.5`), juts into pool (`±16.5`) hovering `0.18m` above water, and intersects boats (`x = ±19.2`). | Move villas outside the resort walls as a clean Mediterranean skyline: `position={[±36.0, 0, vz]}` with `fitBox={[14, 18, 16]} groundAligned`. |
| **P0** | `src/game/PoolPartyMap.tsx:124-130` | **Water Fountain jet baked into solid physics collider:** `<mesh ref={jetRef}>` is inside `<RigidBody colliders="trimesh">`, turning the animated water spray into a permanent solid brick pillar even during the calm phase. | Wrap in `<group position={position}>`, keep only `NormalizedModel` inside `<RigidBody type="fixed" colliders="trimesh">`, and move `<mesh ref={jetRef}>` outside the `RigidBody`. |
| **P1** | `src/game/PoolPartyMap.tsx:338-353` | **All 10 Palm Trees float `0.18m` above pool water:** Placed at `x = ±15.0, y = 0` outside the deck curb (`±14.45`) where water sits at `y = -0.18`. | Move palms onto the deck curb at `x = ±13.9, y = 0.0` (or add stone planter cylinders `y = -0.18..+0.25` under each palm at `±15.0`). |
| **P1** | `src/game/PoolPartyMap.tsx:354-360` | **DJ Speakers directly overlap Potted Plants at `z = 40` & pinch spawn flanks:** `poolSpeaker` (`±12.2, 0, 40`) and `poolPlant` (`±12.6, 0, 40`) are `0.4m` apart with trimesh colliders. | Offset plants to `pz + 9` (`-29, -11, 7, 25, 43`, skipping `43` or moving to `47`), and move DJ speakers to `position={[±12.8, 0, 47.0]}` flanking spawn. |
| **P1** | `src/game/PoolPartyMap.tsx:474-477` | **Lifeguard Tower Roof floats `3.6m` in mid-air:** Pillars end at `y = 14.4`, while the cone roof (`y = 19.6`, height `3.2`) starts at `y = 18.0` with zero upper supports. | Add 4 upper corner posts (`boxGeometry args={[0.55, 4.0, 0.55]}`) at `[±7.6, 16.2, -1.2]` and `[±7.6, 16.2, 2.8]`. |
| **P1** | `src/game/PoolPartyMap.tsx:309-327` | **Overhead String Lights float at `y = 16.8` in empty air:** Resort walls are `13m` tall (`±27.5`) and cable only spans `±15m` with no poles. | Lower to `y = 12.2` and extend cable length to `54` (anchored to `±27.0` resort walls) or add slender poolside posts at `x = ±14.1`. |
| **P1** | `src/game/PoolPartyMap.tsx:369-381` | **Narrow `1.6m` spawn exit bottleneck:** `kit-bread-basket` cabanas (`±2.9`, width `5.4` → `±5.6`) vs `kit-spawn-flank-l/r` (`±7.2`). | Tighten sub-cabanas to `position={[±2.35, 0, 0]}` and `fitBox={[4.5, 2.9, 2.6]}` (widens exit to `2.6m`). |

---

## 5. Candy Land (`src/game/CandyLandMap.tsx`)
*Boardwalk: `x = ±14.0` (guardrails inner `±13.8`), Side Lawns `x = ±13.5..±27.5` at `y = -0.05`, Carnival Walls `x = ±26.5` (inner `±25.7`), South wall `z = +55` (inner `54.0`), North wall `z = -54.5` (inner `-53.5`).*

| Sev | File:Line | Issue | Exact Fix |
|---|---|---|---|
| **P0** | `src/game/CandyLandMap.tsx:224-225` | **Roller Coaster Loops (`candyCoasterLoop` ×2) poke through Carnival Walls & overlap Stalls/Boardwalk:** `uniformHeight={20}` at `x = ±20.5` (only `5.2m` from wall `±25.7`) has half-extent `~7.5–10m` → pierces walls (`±26.5`) and intrudes onto boardwalk/stalls (`±17.2`). | Move outside Carnival Walls as skyline landmarks: `position={[-33.5, 0, -14]}` and `[33.5, 0, 14]`. |
| **P0** | `src/game/CandyLandMap.tsx:221-223` | **Theme Park Entrance embeds into South Wall:** `uniformHeight={11.5}` at `[0, 0, 52.5]` (only `1.5m` from South Wall `54.0`) penetrates wall by `~1.0m`. | Replace with `fitBox={[22, 11.5, 2.8]} groundAligned position={[0, 0, 52.4]}` (Z: `51.0..53.8`). |
| **P0** | `src/game/CandyLandMap.tsx:244-247` | **Park Benches block outer spawn flanks & overlap Candy Canes:** Trimesh benches at `x = ±12.8, z = 41` seal the outer exit behind `kit-spawn-flank-l/r` (`x = ±11.9..±13.8`), and overlap candy canes at `±14.2`. | Use `fitBox={[1.0, 1.4, 2.6]} groundAligned position={[±13.2, 0, sz + 5]}` and omit the `sz = 36` (`z = 41`) bench pair (or move to `z = 46.5`). |
| **P1** | `src/game/CandyLandMap.tsx:371-372` | **Candy Castle Towers clip North Wall:** `uniformHeight={18.5}` at `[±9.2, 0, 0]` (group `z = -50.5`) has radius `~3.5m` → back face reaches local `z = -3.5` (North Wall inner face `-3.0`). | Replace with `fitBox={[6.2, 18.5, 5.2]} groundAligned position={[±9.6, 0, -0.2]}` (local Z: `-2.8..+2.4`). |
| **P1** | `src/game/CandyLandMap.tsx:78-99, 354-361` | **Rotating Peppermint Wheels float `13cm` above floor with undersized collider:** Torus (`y = 2.65`, outer radius `2.52`) hovers with no pedestal; `CuboidCollider` (`3.2×3.6m`) is much smaller than the `5.04×5.04m` visual wheel. | Add a striped support post (`cylinderGeometry` from `y = 0..2.65` at local `z = -0.55`) and update `CuboidCollider` to `args={[2.4, 2.5, 0.5]}` at `y = 2.65`. |
| **P1** | `src/game/CandyLandMap.tsx:252-269` | **Giant Candy Canes & Lollipops (`x = ±14.2`, `uniformHeight = 8.8`)** overhang boardwalk and clip benches/stalls. | Move to `position={[±15.2, -0.05, lz]}` (grounded on mint lawn outside guardrails). |
| **P2** | `src/game/CandyLandMap.tsx:228-243` | **Food/Drink Stalls float `5cm` above lawn (`y = -0.05`) & touch boardwalk edge (`±14.0`).** | Use `fitBox={[5.2, 6.0, 5.8]} groundAligned position={[±19.5, -0.05, sz]}`. |

---

## 6. Classic Detention Compound (`src/game/MapScene.tsx`, `src/game/mapData.ts`)
*Walls: West/East inner face `x = ±25.0` (West Loading Dock ledge extends to `-23.2`, East Pilasters to `+24.325`), South inner `z = +54.5`, North Fortress Wall `z = -50.75..-48.25`.*

| Sev | File:Line | Issue | Exact Fix |
|---|---|---|---|
| **P1** | `src/game/MapScene.tsx:33-34` | **Two Oil Barrels embedded directly into Mid Jersey Barriers:** `[5.8, 0.55, 13.4]` clips into `mid-2` (`X: 2.0..6.4, Z: 12.5..13.5`); `[-6.8, 0.55, -13.2]` clips `0.37m` into `mid-3` (`X: -6.75..-2.25, Z: -13.5..-12.5`). | Move `[5.8, 0.55, 13.4]` → `[6.9, 0.55, 13.4]` and `[-6.8, 0.55, -13.2]` → `[-7.3, 0.55, -13.2]`. |
| **P1** | `src/game/MapScene.tsx:861, 887` | **Master Floodlight Masts half-embedded inside North Fortress Wall:** Masts at `[±11, 0, -48.5]` (radius `0.34`) intersect `wall-north-l/r` (`z = -50.75..-48.25`). | Move both masts behind the wall to `position={[±11, 0, -51.1]}`. |
| **P2** | `src/game/mapData.ts:106` | **`left-2a` creates a deceptive `0.4m` snag crack against West Loading Dock:** `left-2a` (`minX = -22.8`) vs dock ledge (`x = -23.2`). | Shift `left-2a` to `position: [-18.4, 1.7, 13.5]` (`1.4m` walkable flank) or `-20.0` (cleanly sealed). |
| **P2** | `src/game/mapData.ts:105` | **`left-1b` leaves a `0.45m` crack at the `left-1a` L-bunker corner** (`-13.95` vs `-14.4`). | Shift `left-1b` to `position: [-14.2, 1.65, 24.0]` to seal the L-corner cleanly. |
| **P2** | `src/game/MapScene.tsx:568-571` | **West Loading Dock Ledge (`x = -25.2..-23.2`) has no physics collider**, while `MAP_BOUNDS.minX = -23.6` allows runners/bots to clip `0.4m` into the concrete ledge. | Wrap the loading dock mesh in `<RigidBody type="fixed" colliders="cuboid">` or clamp `MAP_BOUNDS.minX` to `-22.8`. |

---

## Recommended Fix Priority Order
1. **Wall-Embedding `fitBox` Sweep (P0):** Fix ToyRoom (`toyBedBunk`, `toyBookcase`, `toyLamp`), Kitchen (`kkFridgeDecorated`, `kkExtractorHood`, `kkCabinet`, `kitMicrowave`, `kkOven`, `kkShelfDecorated`), Pool (`poolVillaA/D/G`), and Candy (`candyCoasterLoop`, `candyParkEntrance`, `candyCastleTower`).
2. **Broken Gameplay / Colliders (P0):** Relocate `pick-decoy-2` (`gameStore.ts:387`), move Kitchen's `kkBurger` off waypoint, remove `jetRef` from Pool's `WaterFountain` RigidBody, and clear Candy's `z = 41` benches.
3. **Floating Structures & Overlaps (P1):** Add Lifeguard Tower upper posts & anchor Pool string lights/palms; add Candy wheel pedestals & fix colliders; un-overlap Classic barrels/masts, Kitchen sugar cubes/cutting board, ToyRoom ruler ramps & instanced toys; widen Kitchen/Pool spawn exit gaps.
